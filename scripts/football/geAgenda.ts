import type { CompetitionData, Match } from '../../src/shared/api/snapshot';
import {
  asObject,
  objectsOf,
  parseJson,
  toText,
} from '../../src/shared/lib/json.ts';
import { normalizeForSearch } from '../../src/shared/lib/search.ts';
import { brasiliaDate } from '../broadcasts.ts';

/**
 * Live football scores from the ge agenda: the query ge.globo.com/agenda
 * makes for its football tab, one Brasília date per request, every game of
 * the day on now (`NOW`) or over (`PAST`), by the same match id as the ge
 * table service. Like the round service (`placar_oficial_*`), it carries the
 * running score only of the games ge follows play by play (its "tempo real":
 * the Brasileirão, the big games abroad); the others stay null until ge
 * publishes the result. Over the round service: one request for every league
 * of a date, and ge's own word that a game is over (`PAST`).
 * Mirrored in the live score Worker (infra/cloudflare/live-scores/worker.js).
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

export const LIVE_AGENDA_URL = 'https://geql.globo.com/graphql';

/** The body of the agenda request for a Brasília date (`YYYY-MM-DD`). */
export const liveAgendaBody = (date: string) => ({
  operationName: 'GetLiveAgenda',
  variables: { date },
  query: LIVE_AGENDA_QUERY,
});

export interface AgendaScore {
  status: 'live' | 'finished';
  /** ge's home team (`firstContestant`), to check the id points at the game. */
  home: string;
  homeScore: number;
  awayScore: number;
}

/** Finished games of the last hours still waiting for ge's final score. */
const RECENT_MS = 36 * 60 * 60 * 1000;

const toScore = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : null;

/**
 * The scored games of an agenda answer by match id. A game without both
 * numbers (ge does not follow it live, or has not started) is left out.
 */
export function parseAgendaScores(json: string): Map<string, AgendaScore> {
  const agenda = asObject(asObject(asObject(parseJson(json)).data).agenda);
  const scores = new Map<string, AgendaScore>();
  const read = (items: unknown, status: AgendaScore['status']) => {
    for (const item of objectsOf(items)) {
      const match = asObject(item.match);
      const id = match.id;
      if (typeof id !== 'number' && typeof id !== 'string') continue;
      const board = asObject(match.scoreboard);
      const homeScore = toScore(board.home);
      const awayScore = toScore(board.away);
      const home = toText(asObject(match.firstContestant).popularName);
      if (homeScore === null || awayScore === null || !home) continue;
      scores.set(String(id), { status, home, homeScore, awayScore });
    }
  };
  read(agenda.now, 'live');
  read(agenda.past, 'finished');
  return scores;
}

/** Live games, and finished ones of the last hours with no score yet. */
function wantsScore(match: Match, now: number): boolean {
  if (match.status === 'live') return true;
  return (
    match.status === 'finished' &&
    (match.homeScore === null || match.awayScore === null) &&
    now - Date.parse(match.startsAt) < RECENT_MS
  );
}

/**
 * Puts the agenda's score on the competition's live games and on finished
 * games still without one (closed by the clock before ge's result). ge's
 * agenda saying the game is over closes it. Never throws: a failure leaves the
 * games as they were and comes back as the log line.
 */
export async function addAgendaScores(
  competition: CompetitionData,
  {
    now,
    fetchAgenda,
  }: { now: number; fetchAgenda: (date: string) => Promise<string | null> },
): Promise<string> {
  const label = competition.label ?? competition.name;
  const wanted = competition.matches.filter((m) => wantsScore(m, now));
  if (wanted.length === 0) return `${label}: no live score to ask`;

  const teams = new Map(competition.teams.map((t) => [t.id, t.name]));
  const dates = [...new Set(wanted.map((m) => brasiliaDate(m.startsAt)))];
  let filled = 0;
  try {
    const scores = new Map<string, AgendaScore>();
    for (const date of dates) {
      const json = await fetchAgenda(date);
      if (json === null) continue;
      for (const [id, score] of parseAgendaScores(json)) scores.set(id, score);
    }
    for (const match of wanted) {
      const score = scores.get(match.id);
      const home = teams.get(match.homeTeamId);
      if (
        !score ||
        !home ||
        normalizeForSearch(home) !== normalizeForSearch(score.home)
      ) {
        continue;
      }
      match.homeScore = score.homeScore;
      match.awayScore = score.awayScore;
      if (score.status === 'finished') match.status = 'finished';
      filled++;
    }
  } catch (error) {
    return `::warning::${label}: ge agenda scores skipped (${String(error)})`;
  }
  return `${label}: ge agenda asked for ${dates.join(', ')}, ${filled} of ${wanted.length} games scored`;
}
