import type {
  CompetitionData,
  CompetitionSlug,
  LivePlan,
  PlannedGame,
} from '../../src/shared/api/snapshot';

/** The live plan, published next to the snapshot for the live Worker. */
export const LIVE_PLAN_FILE = 'live-plan.json';

const HOUR_MS = 60 * 60 * 1000;
/** Games from this long ago (one may still be on) … */
export const PLAN_FROM_MS = 12 * HOUR_MS;
/** … to this far ahead: past the next full run, with a spare day. */
export const PLAN_TO_MS = 36 * HOUR_MS;

/**
 * The games the live Worker may follow in the next hours: football leagues
 * with a known ge table (the round service has the live score) and the NFL
 * (Big Balls). Volleyball stays out: the CBV agenda is the whole season's
 * page, too heavy for the Worker's 10 ms of CPU on the free plan.
 */
export function buildLivePlan(
  competitions: CompetitionData[],
  geTables: Record<CompetitionSlug, string>,
  now: number,
  /** football-data.org id by `competition:id` (scripts/footballData). */
  footballDataIds: Map<string, number> = new Map(),
): LivePlan {
  const games: PlannedGame[] = [];
  for (const competition of competitions) {
    // Football from ge: the leagues of a known table and the competitions
    // with phases (state championships, cups); the Worker finds each game in
    // the ge agenda by its id.
    const football =
      competition.sport === 'futebol' &&
      (geTables[competition.slug] || competition.phases);
    if (!football && competition.slug !== 'nfl') continue;
    const teams = new Map(competition.teams.map((team) => [team.id, team]));
    for (const match of competition.matches) {
      const start = Date.parse(match.startsAt);
      if (match.status !== 'scheduled' && match.status !== 'live') continue;
      if (start < now - PLAN_FROM_MS || start > now + PLAN_TO_MS) continue;
      const home = teams.get(match.homeTeamId);
      const away = teams.get(match.awayTeamId);
      if (!home || !away) continue;
      const footballDataId = footballDataIds.get(
        `${competition.slug}:${match.id}`,
      );
      games.push({
        competition: competition.slug,
        sport: competition.sport,
        id: match.id,
        startsAt: match.startsAt,
        status: match.status,
        round: match.round,
        home: { name: home.name, code: home.code },
        away: { name: away.name, code: away.code },
        ...(footballDataId === undefined ? {} : { footballDataId }),
      });
    }
  }
  return {
    version: 1,
    generatedAt: new Date(now).toISOString(),
    geTables,
    games,
  };
}

/**
 * The ge tables of the published plan, for leagues not asked in this run
 * (a live run, or a source on the fallback): their URLs do not change.
 */
export function previousTables(json: string | null): Record<string, string> {
  if (!json) return {};
  try {
    const value: unknown = JSON.parse(json);
    if (typeof value !== 'object' || value === null) return {};
    const tables: unknown = Reflect.get(value, 'geTables');
    if (typeof tables !== 'object' || tables === null) return {};
    return Object.fromEntries(
      Object.entries(tables).filter(
        (entry): entry is [string, string] =>
          typeof entry[1] === 'string' &&
          entry[1].startsWith('https://api.globoesporte.globo.com/tabela/'),
      ),
    );
  } catch {
    return {};
  }
}

/**
 * The football-data.org ids of the published plan's games, for competitions
 * not collected in this run (a live run asks only those with a game on).
 */
export function previousFootballDataIds(
  json: string | null,
): Map<string, number> {
  const ids = new Map<string, number>();
  if (!json) return ids;
  try {
    const value: unknown = JSON.parse(json);
    if (typeof value !== 'object' || value === null) return ids;
    const games: unknown = Reflect.get(value, 'games');
    if (!Array.isArray(games)) return ids;
    for (const game of games) {
      if (typeof game !== 'object' || game === null) continue;
      const id: unknown = Reflect.get(game, 'footballDataId');
      const slug: unknown = Reflect.get(game, 'competition');
      const matchId: unknown = Reflect.get(game, 'id');
      if (
        typeof id === 'number' &&
        typeof slug === 'string' &&
        typeof matchId === 'string'
      ) {
        ids.set(`${slug}:${matchId}`, id);
      }
    }
  } catch {
    return ids;
  }
  return ids;
}
