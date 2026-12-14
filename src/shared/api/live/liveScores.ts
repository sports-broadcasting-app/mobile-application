import type { LiveScore, Match } from '../snapshot';

/**
 * A live score older than this loses to the saved data: the Worker stopped
 * (no game on, an outage) and the collector's file is the newer word.
 */
export const LIVE_SCORE_MAX_AGE_MS = 10 * 60 * 1000;

export const liveKey = (competition: string, id: string) =>
  `${competition}:${id}`;

/** The live scores by `liveKey`. */
export type LiveScores = ReadonlyMap<string, LiveScore>;

/**
 * The match with its live score on top, when there is a fresh one: status
 * and score only (channels, teams and the rest stay the saved data's). A
 * game the saved data already has finished with a score keeps that end.
 */
export function withLiveScore(
  match: Match,
  scores: LiveScores,
  now: number,
): Match {
  const live = scores.get(liveKey(match.competition, match.id));
  if (!live || now - Date.parse(live.at) > LIVE_SCORE_MAX_AGE_MS) return match;
  if (match.status === 'finished' && match.homeScore !== null) return match;
  if (live.status === 'scheduled') return match;
  if (live.homeScore === null || live.awayScore === null) return match;
  if (
    live.status === match.status &&
    live.homeScore === match.homeScore &&
    live.awayScore === match.awayScore
  ) {
    return match;
  }
  return {
    ...match,
    status: live.status,
    homeScore: live.homeScore,
    awayScore: live.awayScore,
  };
}

export function withLiveScores(
  matches: Match[],
  scores: LiveScores,
  now: number,
): Match[] {
  if (scores.size === 0) return matches;
  return matches.map((match) => withLiveScore(match, scores, now));
}
