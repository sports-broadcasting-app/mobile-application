/**
 * Cloudflare Worker "onde-passa-live": the live score lane. The collector
 * (GitHub Actions, every ~10 min during games) stays the source of
 * everything; this Worker only refreshes the score of the games on now, every
 * minute, into a small public file the app reads every 30 s while a game is
 * on. No database, no user data: it reads one file and writes another.
 *
 * Every minute (cron), it reads `live-plan.json` (the next hours' games,
 * written by the collector, scripts/live/plan.ts) through its R2 binding:
 * - no game in its window (30 min before kickoff to 30 min after the expected
 *   end, or live): it stops there, nothing fetched or written. So outside
 *   game hours it costs one small read a minute;
 * - football: the ge agenda (the GraphQL query of ge.globo.com/agenda),
 *   one request per Brasília date with a game on, every minute (instead of
 *   one per round of each league). Like the ge table service, it has the
 *   running score only of the games ge follows play by play, and it says
 *   when a game is over (`PAST`) instead of a clock rule;
 * - football ge has no score for (games it does not follow live):
 *   football-data.org by the ids the collector found (`footballDataId`),
 *   every 2 minutes (free plan: 10 requests a minute);
 * - NFL: Big Balls, every 5 minutes (free plan: 1,000 requests a day);
 *   in between, the last NFL scores are kept;
 * then writes `live.json` (cache 15 s) to the same bucket. Volleyball stays
 * out: the CBV agenda is the whole season's page, too heavy for the free
 * plan's 10 ms of CPU per run.
 * The window rule mirrors scripts/schedule.ts (scripts/windowMirror.test.ts).
 *
 * Setup (dashboard): Workers & Pages → Create → Worker "onde-passa-live" →
 * Edit code → paste this file → Deploy. Settings → Bindings → R2 bucket,
 * variable name DATA, bucket onde-passa-data. Settings → Variables and
 * Secrets → secrets BIGBALLS_KEY and FOOTBALL_DATA_KEY (the same keys as
 * the GitHub secrets).
 * Settings → Trigger Events → Cron Trigger "* * * * *".
 */

/**
 * Types for `yarn type-check` only; as comments, the paste stays plain
 * JavaScript. They tie the Worker to the contract of the app.
 * @typedef {import('../../../src/shared/api/snapshot').Sport} Sport
 * @typedef {import('../../../src/shared/api/snapshot').PlannedGame} PlannedGame
 * @typedef {import('../../../src/shared/api/snapshot').LivePlan} LivePlan
 * @typedef {import('../../../src/shared/api/snapshot').LiveScore} LiveScore
 * @typedef {import('../../../src/shared/api/snapshot').LiveFile} LiveFile
 * @typedef {Pick<LiveScore, 'status' | 'homeScore' | 'awayScore'>} Score
 * @typedef {{ name: string, code: string }} TeamKey
 * @typedef {{ start: number, status: LiveScore['status'], home: TeamKey, away: TeamKey, homeScore: number | null, awayScore: number | null }} ExternalGame
 * @typedef {{ text(): Promise<string> }} StoredObject
 * @typedef {{ get(key: string): Promise<StoredObject | null>, put(key: string, value: string, options: { httpMetadata: { contentType: string, cacheControl: string } }): Promise<unknown> }} Bucket
 * @typedef {{ DATA: Bucket, BIGBALLS_KEY?: string, FOOTBALL_DATA_KEY?: string }} Env
 * @typedef {(url: string, init?: RequestInit) => Promise<Response>} Fetch
 */

const PLAN_KEY = 'live-plan.json';
const LIVE_KEY = 'live.json';
/** Big Balls is asked on minutes divisible by this (free plan quota). */
export const NFL_EVERY_MINUTES = 5;
/** football-data.org is asked on minutes divisible by this. */
export const FOOTBALL_DATA_EVERY_MINUTES = 2;
const REQUEST_TIMEOUT_MS = 8000;

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const WINDOW_MARGIN_MS = 30 * MINUTE_MS;
/** @type {Record<Sport, number>} */
const MATCH_LENGTH_MS = {
  volei: 2.5 * HOUR_MS,
  futebol: 2.5 * HOUR_MS,
  'futebol-americano': 4 * HOUR_MS,
  basquete: 3 * HOUR_MS,
  automobilismo: 2 * HOUR_MS,
};
/** A game still "live" this long after its expected end is stuck at the source. */
const STALE_LIVE_MS = 6 * HOUR_MS;
/** Brasília is UTC-3 all year (no daylight saving since 2019). */
const BRASILIA_OFFSET_MS = 3 * HOUR_MS;
const GE_GRAPHQL = 'https://geql.globo.com/graphql';
/** The same NFL game at Big Balls starts within this of ge's kickoff. */
const SAME_GAME_MS = 6 * HOUR_MS;

/**
 * Whether a game is live or around its kickoff (mirror of scripts/schedule.ts
 * and of the data trigger Worker).
 * @param {Pick<PlannedGame, 'status' | 'startsAt'>} match
 * @param {Sport} sport
 * @param {number} now
 */
export function inLiveWindow(match, sport, now) {
  const start = Date.parse(match.startsAt);
  const length = MATCH_LENGTH_MS[sport] ?? 3 * HOUR_MS;
  if (match.status === 'live') return now <= start + length + STALE_LIVE_MS;
  if (match.status === 'postponed' || match.status === 'finished') {
    return false;
  }
  return (
    now >= start - WINDOW_MARGIN_MS && now <= start + length + WINDOW_MARGIN_MS
  );
}

/**
 * The planned games on now.
 * @param {LivePlan} plan
 * @param {number} now
 */
export function gamesOn(plan, now) {
  return plan.games.filter((game) => inLiveWindow(game, game.sport, now));
}

/** @param {unknown} value */
const toScore = (value) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : null;

/**
 * The query of the ge agenda's football tab for one Brasília date: games on
 * now and over, by the ge match id. Mirror of scripts/football/geAgenda.ts
 * `LIVE_AGENDA_QUERY` (worker.test.ts checks they are equal).
 */
export const LIVE_AGENDA_QUERY = `query GetLiveAgenda($date: Date!) {
  agenda(filter: { date: $date }) {
    now: items(filter: { moment: NOW }) { ...game }
    past: items(filter: { moment: PAST }) { ...game }
  }
}
fragment game on MatchEventKind {
  match {
    id
    scoreboard { home away }
    firstContestant { ... on Team { popularName } }
    secondContestant { ... on Team { popularName } }
  }
}`;

/**
 * The Brasília date (`YYYY-MM-DD`) of an instant.
 * @param {string} startsAt
 */
export const brasiliaDate = (startsAt) =>
  new Date(Date.parse(startsAt) - BRASILIA_OFFSET_MS)
    .toISOString()
    .slice(0, 10);

/**
 * The scored games of an agenda answer by match id, with ge's home team to
 * check the id (mirror of `parseAgendaScores`). Games without both numbers
 * are left out: ge does not follow them live, or they have not started.
 * @param {string} json
 * @returns {Map<string, Score & { home: string }>}
 */
export function parseAgenda(json) {
  /** @type {any} */
  const body = JSON.parse(json);
  const agenda = body?.data?.agenda ?? {};
  /** @type {Map<string, Score & { home: string }>} */
  const scores = new Map();
  /**
   * @param {unknown} items
   * @param {'live' | 'finished'} status
   */
  const read = (items, status) => {
    for (const item of Array.isArray(items) ? items : []) {
      const match = item?.match;
      if (!match || match.id === undefined || match.id === null) continue;
      const homeScore = toScore(match.scoreboard?.home);
      const awayScore = toScore(match.scoreboard?.away);
      const home = String(match.firstContestant?.popularName ?? '').trim();
      if (homeScore === null || awayScore === null || !home) continue;
      scores.set(String(match.id), { status, home, homeScore, awayScore });
    }
  };
  read(agenda.now, 'live');
  read(agenda.past, 'finished');
  return scores;
}

const FOOTBALL_DATA_LIVE = [
  'IN_PLAY',
  'PAUSED',
  'EXTRA_TIME',
  'PENALTY_SHOOTOUT',
];
const FOOTBALL_DATA_OVER = ['FINISHED', 'AWARDED'];

/**
 * Scored games of a football-data.org `/v4/matches?ids=` answer by its id
 * (mirror of scripts/footballData/scores.ts `parseFootballData`, only what
 * the live file needs).
 * @param {string} json
 * @returns {Map<number, Score>}
 */
export function parseFootballData(json) {
  /** @type {any} */
  const body = JSON.parse(json);
  /** @type {Map<number, Score>} */
  const scores = new Map();
  for (const raw of Array.isArray(body?.matches) ? body.matches : []) {
    const homeScore = toScore(raw?.score?.fullTime?.home);
    const awayScore = toScore(raw?.score?.fullTime?.away);
    const live = FOOTBALL_DATA_LIVE.includes(raw?.status);
    const over = FOOTBALL_DATA_OVER.includes(raw?.status);
    if (
      typeof raw?.id !== 'number' ||
      homeScore === null ||
      awayScore === null
    ) {
      continue;
    }
    if (!live && !over) continue;
    scores.set(raw.id, {
      status: live ? 'live' : 'finished',
      homeScore,
      awayScore,
    });
  }
  return scores;
}

/** @param {string} name */
const plain = (name) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

/**
 * Games of a Big Balls `/v1/matches?league=nfl&date=` answer (mirror of
 * scripts/bigBalls/nfl.ts `parseNflGames`, without the quarters).
 * @param {string} json
 * @returns {ExternalGame[]}
 */
export function parseBigBalls(json) {
  /** @type {any} */
  const body = JSON.parse(json);
  if (!body || body.error || !Array.isArray(body.data)) return [];
  /** @type {ExternalGame[]} */
  const games = [];
  for (const raw of body.data) {
    const start = Date.parse(raw?.kickoff_utc ?? '');
    if (Number.isNaN(start)) continue;
    const homeScore = toScore(raw.score?.home);
    const awayScore = toScore(raw.score?.away);
    const known = raw.status === 'live' || raw.status === 'finished';
    games.push({
      start,
      status:
        homeScore === null || awayScore === null || !known
          ? 'scheduled'
          : raw.status,
      home: { name: String(raw.home?.name ?? '').trim(), code: '' },
      away: { name: String(raw.away?.name ?? '').trim(), code: '' },
      homeScore,
      awayScore,
    });
  }
  return games;
}

/**
 * @param {TeamKey} team
 * @param {TeamKey} other
 */
const sameTeam = (team, other) =>
  (team.code !== '' && team.code === other.code) ||
  team.name.toLowerCase() === other.name.toLowerCase();

/**
 * The score of a planned NFL game among Big Balls games: the same two teams
 * (either order) and a close kickoff, oriented to ge's home and away.
 * @param {PlannedGame} game
 * @param {ExternalGame[]} games
 * @returns {Score | null}
 */
export function findNflScore(game, games) {
  const start = Date.parse(game.startsAt);
  for (const other of games) {
    if (Math.abs(other.start - start) > SAME_GAME_MS) continue;
    const flip =
      sameTeam(game.home, other.away) && sameTeam(game.away, other.home);
    if (
      !flip &&
      !(sameTeam(game.home, other.home) && sameTeam(game.away, other.away))
    ) {
      continue;
    }
    if (other.status === 'scheduled') return null;
    return {
      status: other.status,
      homeScore: flip ? other.awayScore : other.homeScore,
      awayScore: flip ? other.homeScore : other.awayScore,
    };
  }
  return null;
}

/**
 * @param {Bucket} bucket
 * @param {string} key
 * @returns {Promise<any>}
 */
async function readJson(bucket, key) {
  try {
    const object = await bucket.get(key);
    return object ? JSON.parse(await object.text()) : null;
  } catch {
    return null;
  }
}

/**
 * @param {Fetch} fetcher
 * @param {string} url
 * @param {Record<string, string>} [headers]
 */
async function getText(fetcher, url, headers = {}) {
  const response = await fetcher(url, {
    headers: { 'User-Agent': 'onde-passa-live', ...headers },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}

/**
 * One run: what it did, for the Worker log. Exported for tests (`fetcher`
 * stands for `fetch`).
 * @param {Env} env
 * @param {number} now
 * @param {Fetch} fetcher
 */
export async function run(env, now, fetcher) {
  /** @type {LivePlan | null} */
  const plan = await readJson(env.DATA, PLAN_KEY);
  if (!plan || plan.version !== 1 || !Array.isArray(plan.games)) {
    return 'no live plan';
  }
  const on = gamesOn(plan, now);
  if (on.length === 0) return 'no game on';

  /** @type {LiveFile | null} */
  const previous = await readJson(env.DATA, LIVE_KEY);
  /** @type {Map<string, LiveScore>} */
  const kept = new Map(
    (Array.isArray(previous?.scores) ? previous.scores : []).map(
      /** @param {LiveScore} s */ (s) => [`${s.competition}:${s.id}`, s],
    ),
  );
  const at = new Date(now).toISOString();
  /** @type {LiveScore[]} */
  const scores = [];
  /** @type {string[]} */
  const log = [];
  /** @param {PlannedGame} game */
  const keep = (game) => {
    const old = kept.get(`${game.competition}:${game.id}`);
    if (old) scores.push(old);
  };

  // Football: the ge agenda, one request per Brasília date with a game on.
  const football = on.filter((game) => game.sport === 'futebol');
  /** Football games ge gave no score for this minute. @type {PlannedGame[]} */
  const unscored = [];
  for (const date of new Set(football.map((g) => brasiliaDate(g.startsAt)))) {
    const games = football.filter((g) => brasiliaDate(g.startsAt) === date);
    try {
      const response = await fetcher(GE_GRAPHQL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'onde-passa-live',
        },
        body: JSON.stringify({
          operationName: 'GetLiveAgenda',
          variables: { date },
          query: LIVE_AGENDA_QUERY,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok)
        throw new Error(`ge agenda answered ${response.status}`);
      const found = parseAgenda(await response.text());
      let scored = 0;
      for (const game of games) {
        const score = found.get(game.id);
        // The id must point at the same game (ge's home team).
        if (!score || plain(score.home) !== plain(game.home.name)) {
          unscored.push(game);
          continue;
        }
        scores.push({
          competition: game.competition,
          id: game.id,
          status: score.status,
          homeScore: score.homeScore,
          awayScore: score.awayScore,
          at,
        });
        scored++;
      }
      log.push(`ge ${date} ok (${scored} of ${games.length})`);
    } catch (error) {
      unscored.push(...games);
      log.push(`ge failed: ${String(error)}`);
    }
  }

  // The rest from football-data.org every FOOTBALL_DATA_EVERY_MINUTES, by
  // the ids the collector linked; the last scores in between.
  const linked = unscored.filter((g) => g.footballDataId !== undefined);
  const footballDataMinute =
    Math.floor(now / MINUTE_MS) % FOOTBALL_DATA_EVERY_MINUTES === 0 &&
    Boolean(env.FOOTBALL_DATA_KEY);
  if (linked.length > 0 && footballDataMinute) {
    try {
      const found = parseFootballData(
        await getText(
          fetcher,
          `https://api.football-data.org/v4/matches?ids=${linked.map((g) => g.footballDataId).join(',')}`,
          { 'X-Auth-Token': env.FOOTBALL_DATA_KEY ?? '' },
        ),
      );
      let scored = 0;
      for (const game of unscored) {
        const score =
          game.footballDataId === undefined
            ? undefined
            : found.get(game.footballDataId);
        if (!score) {
          keep(game);
          continue;
        }
        scores.push({
          competition: game.competition,
          id: game.id,
          ...score,
          at,
        });
        scored++;
      }
      log.push(`football-data ok (${scored} of ${linked.length})`);
    } catch (error) {
      unscored.forEach(keep);
      log.push(`football-data failed: ${String(error)}`);
    }
  } else {
    unscored.forEach(keep);
  }

  // NFL: Big Balls every NFL_EVERY_MINUTES; the last scores in between.
  const nfl = on.filter((game) => game.competition === 'nfl');
  const nflMinute =
    Math.floor(now / MINUTE_MS) % NFL_EVERY_MINUTES === 0 &&
    Boolean(env.BIGBALLS_KEY);
  if (nfl.length > 0 && nflMinute) {
    try {
      const dates = [...new Set(nfl.map((g) => g.startsAt))]
        .map((startsAt) => new Date(startsAt).toISOString().slice(0, 10))
        .filter((date, index, all) => all.indexOf(date) === index)
        .slice(0, 2);
      /** @type {ExternalGame[]} */
      const games = [];
      for (const date of dates) {
        games.push(
          ...parseBigBalls(
            await getText(
              fetcher,
              `https://api.bigballsdata.com/v1/matches?league=nfl&date=${date}&tz=UTC&limit=50`,
              { 'x-api-key': env.BIGBALLS_KEY ?? '' },
            ),
          ),
        );
      }
      for (const game of nfl) {
        const score = findNflScore(game, games);
        if (score) {
          scores.push({ competition: 'nfl', id: game.id, ...score, at });
        } else keep(game);
      }
      log.push(`nfl ok (${dates.join(', ')})`);
    } catch (error) {
      nfl.forEach(keep);
      log.push(`nfl failed: ${String(error)}`);
    }
  } else {
    nfl.forEach(keep);
  }

  /** @type {LiveFile} */
  const file = { version: 1, generatedAt: at, scores };
  await env.DATA.put(LIVE_KEY, JSON.stringify(file), {
    httpMetadata: {
      contentType: 'application/json',
      cacheControl: 'public, max-age=15',
    },
  });
  return `${on.length} games on, ${scores.length} scores; ${log.join('; ')}`;
}

export default {
  /**
   * @param {{ scheduledTime: number }} event
   * @param {Env} env
   * @param {{ waitUntil(promise: Promise<unknown>): void }} ctx
   */
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      run(env, event.scheduledTime, fetch).then((line) => console.log(line)),
    );
  },
  // The Worker has no public use; its URL only says so.
  async fetch() {
    return new Response('Not found', { status: 404 });
  },
};
