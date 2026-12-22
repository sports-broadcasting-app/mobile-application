import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CompetitionSlug } from '../src/shared/api/snapshot';
import { parseJson } from '../src/shared/lib/json.ts';
import { addNbaQuarters } from './apiSports/nba.ts';
import { addNflScores } from './bigBalls/nfl.ts';
import { applyBroadcasts, toBroadcastFile } from './broadcasts.ts';
import {
  collectWithFallback,
  loadPrevious,
  toPublished,
  type Source,
} from './fallback.ts';
import { staleCompetitions } from './freshness.ts';
import { collectCup } from './cups/collect.ts';
import { CUPS } from './cups/cups.ts';
import { collectFootballLeague } from './football/collect.ts';
import {
  addAgendaScores,
  LIVE_AGENDA_URL,
  liveAgendaBody,
} from './football/geAgenda.ts';
import {
  addFootballDataScores,
  footballDataUrl,
  parseFootballData,
  type FootballDataGame,
} from './footballData/scores.ts';
import {
  buildLivePlan,
  LIVE_PLAN_FILE,
  previousFootballDataIds,
  previousTables,
} from './live/plan.ts';
import { FOOTBALL_LEAGUES } from './football/leagues.ts';
import { fetchText } from './http.ts';
import { collectMotorSeries } from './motor/collect.ts';
import { addGeStandings } from './motor/geStandings.ts';
import { AGENDA_QUERY } from './motor/parseGe.ts';
import { MOTOR_SERIES } from './motor/series.ts';
import { fixturesIO, networkIO } from './source.ts';
import { collectNba } from './nba/collect.ts';
import { collectNfl } from './nfl/collect.ts';
import { toLegacySnapshot } from './legacy.ts';
import { assertOldBuildsRead } from './oldBuilds.ts';
import { liveCompetitions, planSources } from './schedule.ts';
import { collectSuperliga } from './superliga/collect.ts';
import { assertValidSnapshot } from './validate.ts';
import { addYouTubeBroadcasts } from './youtube/streams.ts';

export const SNAPSHOT_FILE = 'onde-passa.json';
/** Read by the first app release; see legacy.ts. */
export const LEGACY_FILE = 'superliga.json';
/** Broadcasters the sources miss (Netflix, Prime Video), curated by hand. */
const BROADCASTS_FILE = new URL('./broadcasts.json', import.meta.url);

/**
 * Usage: collect.ts <output dir> [dir with saved pages, skips the network]
 * Writes onde-passa.json (every competition) and superliga.json (legacy).
 * With PREVIOUS_SNAPSHOT_URL (the published file), a source that fails keeps
 * its competitions from there instead of failing the whole run.
 */
async function main(): Promise<void> {
  const [outputDir, fixturesDir] = process.argv.slice(2);
  if (!outputDir) throw new Error('Missing the output directory');
  // Offline runs read saved pages and never touch the published file.
  const io = fixturesDir ? fixturesIO(fixturesDir) : networkIO;

  const previousUrl = process.env.PREVIOUS_SNAPSHOT_URL;
  const previous =
    previousUrl && !io.offline ? await loadPrevious(previousUrl) : null;

  const previousOf = (slug: CompetitionSlug) =>
    previous?.competitions.find((c) => c.slug === slug);

  // Live runs (game windows, started by the Worker) only refresh the listed
  // competitions and only around their games; full runs refresh everything.
  const live = io.offline
    ? null
    : liveCompetitions(
        process.env.COLLECT_MODE,
        process.env.COLLECT_COMPETITIONS,
      );
  const liveOptions = { live: live !== null };
  // The ge table of each football league read in this run, for the live
  // plan; the others keep the published plan's.
  const geTables: Record<string, string> = {};
  console.log(
    live ? `Live run: ${[...live].join(', ')}` : 'Full run: every competition',
  );

  // The ge agenda answers for every football league at once: one request
  // per date per run.
  const agendas = new Map<string, Promise<string | null>>();
  const fetchAgenda = (date: string, fixture: string) => {
    const known = agendas.get(date);
    if (known) return known;
    const asked = io.post(LIVE_AGENDA_URL, liveAgendaBody(date), fixture);
    agendas.set(date, asked);
    return asked;
  };

  // football-data.org: every game of its leagues around now, one request a
  // run shared by the football sources (free plan: 10 a minute). No key
  // (offline runs too) or an error leaves ge's scores alone.
  const footballDataKey = io.offline
    ? undefined
    : process.env.FOOTBALL_DATA_KEY;
  let footballData: Promise<FootballDataGame[]> | null = null;
  const withFootballData = async (
    apply: (games: FootballDataGame[]) => string,
  ): Promise<string> => {
    if (!footballDataKey) return 'football-data.org: no key, skipped';
    footballData ??= fetchText(
      footballDataUrl(
        FOOTBALL_LEAGUES.flatMap((l) =>
          l.footballDataCode ? [l.footballDataCode] : [],
        ),
        Date.now(),
      ),
      { headers: { 'X-Auth-Token': footballDataKey } },
    ).then(parseFootballData);
    try {
      return apply(await footballData);
    } catch (error) {
      return `::warning::football-data.org skipped (${String(error)})`;
    }
  };
  // ge match → football-data.org game, for the live plan.
  const footballDataIds = new Map<string, number>();

  const sources: Source[] = [
    {
      name: 'Superliga (CBV)',
      slugs: ['masculina', 'feminina'],
      collect: () => collectSuperliga(io),
    },
    // One source per league of FOOTBALL_LEAGUES: one failing keeps only
    // its own data from the published file.
    ...FOOTBALL_LEAGUES.map((league): Source => ({
      name: `${league.name} (ge)`,
      slugs: [league.slug],
      collect: async () => {
        const football = await collectFootballLeague(
          league,
          io,
          Date.now(),
          previousOf(league.slug),
          {
            ...liveOptions,
            onTable: (phaseUrl) => {
              geTables[league.slug] = phaseUrl;
            },
          },
        );
        // The ge agenda: ge's word that a game is over, and the result of
        // finished games still without one. Offline runs read
        // football-agenda-YYYY-MM-DD.json when saved.
        console.log(
          await addAgendaScores(football, {
            now: Date.now(),
            fetchAgenda: (date) =>
              fetchAgenda(date, `football-agenda-${date}.json`),
          }),
        );
        // What ge left without a score, from football-data.org.
        if (league.footballDataCode) {
          console.log(
            await withFootballData((games) =>
              addFootballDataScores(
                football,
                league.footballDataCode ?? '',
                games,
                Date.now(),
                footballDataIds,
              ),
            ),
          );
        }
        return [football];
      },
    })),
    // Competitions with phases (state championships, cups), one source each.
    ...CUPS.map((cup): Source => ({
      name: `${cup.name} (ge)`,
      slugs: [cup.slug],
      collect: async () => {
        const collected = await collectCup(
          cup,
          io,
          Date.now(),
          previousOf(cup.slug),
          liveOptions,
        );
        // Live and late scores from the ge agenda, as the leagues.
        console.log(
          await addAgendaScores(collected, {
            now: Date.now(),
            fetchAgenda: (date) =>
              fetchAgenda(date, `football-agenda-${date}.json`),
          }),
        );
        return [collected];
      },
    })),
    {
      name: 'NFL (ge)',
      slugs: ['nfl'],
      collect: async () => {
        const nfl = await collectNfl(
          io,
          Date.now(),
          previousOf('nfl'),
          liveOptions,
        );
        // Live and quarter scores come from Big Balls (ge has none);
        // offline runs skip it.
        console.log(
          await addNflScores(nfl, previousOf('nfl'), {
            key: io.offline ? undefined : process.env.BIGBALLS_KEY,
            now: Date.now(),
            fetchText: (url, key) =>
              fetchText(url, { headers: { 'x-api-key': key } }),
          }),
        );
        return [nfl];
      },
    },
    {
      name: 'NBA (ge)',
      slugs: ['nba'],
      collect: async () => {
        const nba = await collectNba(
          io,
          Date.now(),
          previousOf('nba'),
          liveOptions,
        );
        // Quarters come from API-Sports (ge has none); offline runs skip it.
        console.log(
          await addNbaQuarters(nba, previousOf('nba'), {
            key: io.offline ? undefined : process.env.API_SPORTS_KEY,
            now: Date.now(),
            fetchText: (url, key) =>
              fetchText(url, { headers: { 'x-apisports-key': key } }),
          }),
        );
        return [nba];
      },
    },
    // One source per series of MOTOR_SERIES, each from the ge agenda.
    ...MOTOR_SERIES.map((series): Source => ({
      name: `${series.name} (ge agenda)`,
      slugs: [series.slug],
      collect: async () => {
        const collected = await collectMotorSeries(series, {
          now: Date.now(),
          previous: previousOf(series.slug),
          live: live !== null,
          // Offline runs read {slug}-agenda-YYYY-MM-DD.json; a missing
          // date is a date without sessions.
          fetchAgenda: (date) =>
            io.post(
              'https://geql.globo.com/graphql',
              {
                operationName: 'GetMotorsportAgenda',
                variables: { date },
                query: AGENDA_QUERY,
              },
              `${series.slug}-agenda-${date}.json`,
            ),
        });
        // Drivers' and constructors' tables from ge; a failure keeps the
        // published ones and never fails the calendar.
        console.log(
          await addGeStandings(series, collected, previousOf(series.slug), {
            io,
            live: live !== null,
            now: Date.now(),
          }),
        );
        return [collected];
      },
    })),
  ];

  const plan = planSources(sources, live, previous);
  const { competitions: collected } = await collectWithFallback(
    plan.collect,
    previous,
  );
  // Same order as the sources, whichever were asked.
  const order: string[] = sources.flatMap((s) => s.slugs);
  const competitions = [...collected, ...plan.kept].sort(
    (a, b) => order.indexOf(a.slug) - order.indexOf(b.slug),
  );
  // On every run, kept competitions included: a live run asks ge for the
  // round again, and ge has no streaming broadcasters.
  const broadcasts = toBroadcastFile(
    parseJson(await readFile(BROADCASTS_FILE, 'utf8')),
  );
  for (const line of applyBroadcasts(competitions, broadcasts)) {
    console.log(line);
  }
  // Games streamed on YouTube (CazéTV, SportyNet), which ge does not list:
  // matched by teams and time; offline runs skip it.
  console.log(
    await addYouTubeBroadcasts(competitions, previous?.competitions ?? [], {
      key: io.offline ? undefined : process.env.YOUTUBE_API_KEY,
      full: live === null,
      fetchText: (url, key) =>
        fetchText(url, { headers: { 'x-goog-api-key': key } }),
    }),
  );

  const snapshot = toPublished(new Date().toISOString(), competitions);
  assertValidSnapshot(snapshot);
  const legacy = toLegacySnapshot(snapshot);
  // Builds already installed cannot be fixed: never publish what they reject.
  assertOldBuildsRead({
    'onde-passa.json': snapshot,
    'superliga.json': legacy,
  });

  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, SNAPSHOT_FILE), JSON.stringify(snapshot));
  await writeFile(join(outputDir, LEGACY_FILE), JSON.stringify(legacy));

  // The live Worker's list of games (scripts/live/plan.ts); its ge tables
  // merge the published plan's with this run's.
  const previousPlan =
    previousUrl && !io.offline
      ? await fetchText(
          previousUrl.replace(SNAPSHOT_FILE, LIVE_PLAN_FILE),
          {},
          [],
        ).catch(() => null)
      : null;
  const livePlan = buildLivePlan(
    competitions,
    { ...previousTables(previousPlan), ...geTables },
    Date.now(),
    new Map([...previousFootballDataIds(previousPlan), ...footballDataIds]),
  );
  await writeFile(join(outputDir, LIVE_PLAN_FILE), JSON.stringify(livePlan));
  console.log(`Live plan: ${livePlan.games.length} games`);

  // Published anyway (the other sources are fresh); the workflow turns the
  // run red after the upload, so a source stuck on old data is noticed.
  const stale = staleCompetitions(competitions, Date.now());
  if (stale.length > 0) {
    console.log(`::warning title=Stale data::${stale.join('; ')}`);
    if (process.env.GITHUB_OUTPUT) {
      await appendFile(
        process.env.GITHUB_OUTPUT,
        `stale=${stale.join('; ')}\n`,
      );
    }
  }

  for (const c of competitions) {
    console.log(
      c.sessions
        ? `${c.name}: ${c.sessions.length} sessions, updated ${c.updatedAt}`
        : `${c.name}: ${c.teams.length} teams, ${c.matches.length} matches, ${c.transfers?.length ?? 0} transfers, updated ${c.updatedAt}`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
