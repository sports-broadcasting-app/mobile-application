import type {
  CompetitionData,
  Match,
  MatchStatus,
  Team,
} from '../../src/shared/api/snapshot';
import {
  asObject,
  objectsOf,
  parseJson,
  toText,
} from '../../src/shared/lib/json.ts';
import { normalizeForSearch } from '../../src/shared/lib/search.ts';

/**
 * Scores from football-data.org (free plan: 12 leagues, Brasileirão, Premier
 * League, La Liga, Serie A and Champions League among them, 10 requests a
 * minute, header `X-Auth-Token`). ge has a running score only for the games
 * it follows play by play; football-data.org has every game of those
 * leagues while on (`IN_PLAY`, `PAUSED`) and over. Used only where ge left a
 * game without a score; ge stays the source of everything else.
 */
export const FOOTBALL_DATA_API = 'https://api.football-data.org/v4';

export interface FootballDataGame {
  id: number;
  /** League code (`PL`, `BSA`…). */
  code: string;
  startMs: number;
  status: MatchStatus;
  home: string[];
  away: string[];
  homeScore: number | null;
  awayScore: number | null;
}

const HOUR_MS = 60 * 60 * 1000;
/** Games asked: from this long ago … */
const FROM_MS = 12 * HOUR_MS;
/** … to this far ahead (the live plan's reach). */
const TO_MS = 36 * HOUR_MS;
/**
 * The same game's kickoff at ge and football-data.org may differ (ge once
 * had a Premier League game an hour late); the clubs decide within this.
 */
const SAME_GAME_MS = 3 * HOUR_MS;
/** Finished games of the last hours still waiting for a score. */
const RECENT_MS = 36 * HOUR_MS;

const LIVE = new Set(['IN_PLAY', 'PAUSED', 'EXTRA_TIME', 'PENALTY_SHOOTOUT']);
const OVER = new Set(['FINISHED', 'AWARDED']);

const toScore = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : null;

const utcDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The request for every game of `codes` around `now` (one call). */
export function footballDataUrl(codes: string[], now: number): string {
  const from = utcDate(now - FROM_MS);
  const to = utcDate(now + TO_MS);
  return `${FOOTBALL_DATA_API}/matches?competitions=${codes.join(',')}&dateFrom=${from}&dateTo=${to}`;
}

/** The names a club goes by there: full, short and the three letters. */
function namesOf(raw: unknown): string[] {
  const team = asObject(raw);
  return [team.name, team.shortName, team.tla]
    .map((value) => toText(value))
    .filter((value): value is string => value !== null);
}

/** Games of a `/v4/matches` answer; throws on an API error message. */
export function parseFootballData(json: string): FootballDataGame[] {
  const body = asObject(parseJson(json));
  const message = toText(body.message);
  if (!Array.isArray(body.matches)) {
    throw new Error(message ?? 'football-data.org: no matches in the answer');
  }
  const games: FootballDataGame[] = [];
  for (const raw of objectsOf(body.matches)) {
    const id = raw.id;
    const startMs = Date.parse(toText(raw.utcDate) ?? '');
    const code = toText(asObject(raw.competition).code);
    if (typeof id !== 'number' || Number.isNaN(startMs) || !code) continue;
    const state = toText(raw.status) ?? '';
    const score = asObject(asObject(raw.score).fullTime);
    games.push({
      id,
      code,
      startMs,
      status: LIVE.has(state)
        ? 'live'
        : OVER.has(state)
          ? 'finished'
          : state === 'POSTPONED'
            ? 'postponed'
            : 'scheduled',
      home: namesOf(raw.homeTeam),
      away: namesOf(raw.awayTeam),
      homeScore: toScore(score.home),
      awayScore: toScore(score.away),
    });
  }
  return games;
}

/** Words that say nothing about which club it is. */
const FILLER = new Set([
  'fc',
  'cf',
  'ac',
  'afc',
  'sc',
  'cd',
  'ca',
  'rc',
  'cr',
  'ec',
  'club',
  'clube',
  'de',
  'da',
  'do',
  'del',
  'la',
]);

const wordsOf = (name: string) =>
  normalizeForSearch(name)
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((word) => word.length >= 3 && !FILLER.has(word));

/**
 * How well a ge club and a football-data.org club agree: the words they
 * share (ge writes some in Portuguese: "Bayern de Munique" still shares
 * "bayern" with "FC Bayern München"), plus one for the same three letters.
 * 0 is another club. Both clubs of a game must agree, in the same league
 * around the same kickoff, so one shared word ("Manchester") is enough to
 * tell; the best agreement wins when two games fit.
 */
export function clubMatch(
  team: Pick<Team, 'name' | 'code'>,
  names: string[],
): number {
  const [full = '', short = '', tla = ''] = names;
  const theirs = new Set([...wordsOf(full), ...wordsOf(short)]);
  const common = wordsOf(team.name).filter((word) => theirs.has(word)).length;
  const sameCode = tla !== '' && tla.toUpperCase() === team.code.toUpperCase();
  return common + (sameCode ? 1 : 0);
}

/**
 * The football-data.org game of a ge match: the same league, a close
 * kickoff and both clubs (the best agreement when several fit).
 */
export function findFootballDataGame(
  match: Match,
  home: Team,
  away: Team,
  code: string,
  games: FootballDataGame[],
): FootballDataGame | null {
  const start = Date.parse(match.startsAt);
  let best: FootballDataGame | null = null;
  let bestScore = 0;
  for (const game of games) {
    if (game.code !== code || Math.abs(game.startMs - start) > SAME_GAME_MS) {
      continue;
    }
    const homeAgrees = clubMatch(home, game.home);
    const awayAgrees = clubMatch(away, game.away);
    if (homeAgrees === 0 || awayAgrees === 0) continue;
    if (homeAgrees + awayAgrees > bestScore) {
      best = game;
      bestScore = homeAgrees + awayAgrees;
    }
  }
  return best;
}

/** Live games, and finished ones of the last hours, still without a score. */
function wantsScore(match: Match, now: number): boolean {
  if (match.homeScore !== null && match.awayScore !== null) return false;
  if (match.status === 'live') return true;
  return (
    match.status === 'finished' && now - Date.parse(match.startsAt) < RECENT_MS
  );
}

/**
 * Links the competition's games to football-data.org (`ids`: ge match id →
 * football-data.org id, for the live plan) and puts its score on the games
 * ge left without one. A game it says is over is closed.
 */
export function addFootballDataScores(
  competition: CompetitionData,
  code: string,
  games: FootballDataGame[],
  now: number,
  ids: Map<string, number>,
): string {
  const label = competition.label ?? competition.name;
  const teams = new Map(competition.teams.map((team) => [team.id, team]));
  let linked = 0;
  let filled = 0;
  for (const match of competition.matches) {
    const start = Date.parse(match.startsAt);
    if (start < now - FROM_MS || start > now + TO_MS) continue;
    const home = teams.get(match.homeTeamId);
    const away = teams.get(match.awayTeamId);
    if (!home || !away) continue;
    const game = findFootballDataGame(match, home, away, code, games);
    if (!game) continue;
    ids.set(`${competition.slug}:${match.id}`, game.id);
    linked++;
    if (
      !wantsScore(match, now) ||
      game.homeScore === null ||
      game.awayScore === null ||
      (game.status !== 'live' && game.status !== 'finished')
    ) {
      continue;
    }
    match.homeScore = game.homeScore;
    match.awayScore = game.awayScore;
    if (game.status === 'finished') match.status = 'finished';
    filled++;
  }
  return `${label}: football-data.org linked ${linked} games, scored ${filled}`;
}
