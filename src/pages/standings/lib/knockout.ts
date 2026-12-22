import type {
  CompetitionPhase,
  KnockoutTie,
  Match,
  SetScore,
  TieSide,
} from '@/shared/api/snapshot';

/** A side's goals in each game of the tie (null before it starts), and in all. */
export interface SideScore {
  legs: (number | null)[];
  /** Sum of the games played; null before the first one. */
  total: number | null;
  /** Shoot-out goals of the deciding game, when there was one. */
  penalties: number | null;
}

/** The tie's games, in order, that the saved data has. */
export function tieMatches(
  tie: KnockoutTie,
  matchesById: Map<string, Match>,
): Match[] {
  return tie.matchIds
    .map((id) => matchesById.get(id))
    .filter((match): match is Match => match !== undefined);
}

/**
 * One side's goals in each game. Home and away swap between the legs, so a
 * known club is found by id; a side still to be decided has no goals.
 */
export function sideScore(
  side: TieSide,
  isHome: boolean,
  matches: Match[],
): SideScore {
  const goals = (match: Match, score: SetScore | null | undefined) => {
    if (!score) return null;
    const home = side.teamId
      ? match.homeTeamId === side.teamId
      : isHome && matches.indexOf(match) === 0;
    return home ? score.home : score.away;
  };
  const legs = matches.map((match) =>
    match.homeScore === null || match.awayScore === null
      ? null
      : goals(match, { home: match.homeScore, away: match.awayScore }),
  );
  const played = legs.filter((value): value is number => value !== null);
  const last = matches[matches.length - 1];
  return {
    legs,
    total: played.length > 0 ? played.reduce((a, b) => a + b, 0) : null,
    penalties: last ? goals(last, last.penalties) : null,
  };
}

/**
 * The game the tie points to: the one on now, else the next to play, else
 * the last one played.
 */
export function focusMatch(matches: Match[]): Match | undefined {
  return (
    matches.find((match) => match.status === 'live') ??
    matches.find(
      (match) => match.status === 'scheduled' || match.status === 'postponed',
    ) ??
    matches[matches.length - 1]
  );
}

/** Ties with the user's team first, otherwise in the source's order. */
export function sortTies(
  ties: KnockoutTie[],
  isFavorite: (teamId: string) => boolean,
): KnockoutTie[] {
  const favorite = (tie: KnockoutTie) =>
    [tie.home.teamId, tie.away.teamId].some(
      (id) => id !== null && isFavorite(id),
    )
      ? 0
      : 1;
  return [...ties].sort((a, b) => favorite(a) - favorite(b));
}

/** The phase the screen opens on: the current one, else the first. */
export function defaultPhase(
  phases: CompetitionPhase[],
): CompetitionPhase | undefined {
  return phases.find((phase) => phase.current) ?? phases[0];
}

/** "Ida", "Volta", or nothing for a single game. */
export function legName(index: number, legs: number): string | null {
  if (legs < 2) return null;
  if (legs === 2) return index === 0 ? 'Ida' : 'Volta';
  return `Jogo ${index + 1}`;
}

/**
 * ge writes both sides of a tie not decided yet alike ("Venc. Quartas 1 ou
 * 2"): each side gets its own ("Venc. Quartas 1", "Venc. Quartas 2").
 */
export function splitSides(tie: KnockoutTie): KnockoutTie {
  const { home, away } = tie;
  if (home.teamId || away.teamId || !home.label || home.label !== away.label) {
    return tie;
  }
  const [, prefix, first, second] =
    home.label.match(/^(.*?)(\d+) ou (\d+)$/) ?? [];
  if (prefix === undefined || !first || !second) return tie;
  return {
    ...tie,
    home: { teamId: null, label: `${prefix}${first}` },
    away: { teamId: null, label: `${prefix}${second}` },
  };
}

/** A tie that says something: a club, or sides told apart ("Sorteio" twice does not). */
export const isTold = ({ home, away }: KnockoutTie) =>
  home.teamId !== null || away.teamId !== null || home.label !== away.label;
