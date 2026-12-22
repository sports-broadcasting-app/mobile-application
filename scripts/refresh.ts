import type { CompetitionData, Match } from '../src/shared/api/snapshot';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** Settled: every game finished and the last one this long ago. */
const SETTLED_AFTER_MS = 36 * HOUR_MS;
/**
 * Every round is fetched again once the last full pass is this old: about a
 * week, the half day of slack so the daily 06:00 full run of the seventh day
 * does it even when the last pass ran late (GitHub's backup cron starts
 * hours late). Live runs never do it.
 */
export const FULL_REFRESH_EVERY_MS = 6.5 * DAY_MS;

/**
 * A round that is over: every game finished, the last one over 36 h ago.
 * Full runs between two full passes take it from the published file instead
 * of asking for it again.
 */
export function isSettled(games: Match[], now: number): boolean {
  if (games.length === 0) return false;
  return (
    games.every((m) => m.status === 'finished') &&
    Math.max(...games.map((m) => Date.parse(m.startsAt))) <
      now - SETTLED_AFTER_MS
  );
}

/**
 * Whether this run asks for every round. Based on the age of the last full
 * pass, not on the clock: GitHub delays scheduled runs by hours, so a fixed
 * hour or weekday could be skipped. No previous data, or data from before
 * this field existed, means a full pass.
 */
export function needsFullRefresh(
  previous: CompetitionData | undefined,
  now: number,
): boolean {
  const last = previous?.fullRefreshAt
    ? Date.parse(previous.fullRefreshAt)
    : NaN;
  return Number.isNaN(last) || now - last >= FULL_REFRESH_EVERY_MS;
}

/** The `fullRefreshAt` a competition carries out of this run. */
export function refreshMark(
  full: boolean,
  previous: CompetitionData | undefined,
  now: number,
): { fullRefreshAt?: string } {
  if (full) return { fullRefreshAt: new Date(now).toISOString() };
  return previous?.fullRefreshAt
    ? { fullRefreshAt: previous.fullRefreshAt }
    : {};
}

/** The published matches of each round, by round number. */
export function matchesByRound(
  previous: CompetitionData | undefined,
): Map<number | null, Match[]> {
  const rounds = new Map<number | null, Match[]>();
  for (const match of previous?.matches ?? []) {
    rounds.set(match.round, [...(rounds.get(match.round) ?? []), match]);
  }
  return rounds;
}
