import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSync } from './sync/SyncContext';
import { useLiveScores } from './live/LiveScoresContext';
import { withLiveScore, withLiveScores } from './live/liveScores';
import {
  countTransfers,
  getCompetitionStarts,
  getCompetitionMatches,
  getGrandPrix,
  getMatch,
  getMatchesBetween,
  getNextSessions,
  getPhasedCompetitions,
  getPhases,
  getRankings,
  getSeasonActivity,
  getSessionsBetween,
  getStandings,
  getTeams,
  getTeamsOf,
  getTransfers,
} from './database';
import { CompetitionSlug, Match, Team } from './snapshot';
import { getDayBounds } from '@/shared/lib/date';

const NEXT_MATCHES_LIMIT = 6;
const STATUS_ORDER: Record<Match['status'], number> = {
  live: 0,
  scheduled: 1,
  postponed: 1,
  finished: 2,
};

export function useTeamsById(): Map<string, Team> {
  const { dataVersion } = useSync();
  const { data } = useQuery({
    queryKey: ['teams', dataVersion],
    queryFn: () => getTeams(),
  });
  return useMemo(
    () => new Map((data ?? []).map((team) => [team.id, team])),
    [data],
  );
}

export function useTeams(competition: CompetitionSlug) {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: ['teams', competition, dataVersion],
    queryFn: () => getTeams(competition),
  });
}

export function sortForDisplay(
  matches: Match[],
  isFavorite: (teamId: string) => boolean,
): Match[] {
  const favoriteRank = (match: Match) =>
    isFavorite(match.homeTeamId) || isFavorite(match.awayTeamId) ? 0 : 1;

  return [...matches].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      favoriteRank(a) - favoriteRank(b) ||
      Date.parse(a.startsAt) - Date.parse(b.startsAt),
  );
}

/**
 * The day's games, with the live scores on top while games are on (the
 * minute-by-minute file of the live Worker, `LiveScoresProvider`).
 */
export function useDayMatches(day: Date) {
  const { dataVersion } = useSync();
  const live = useLiveScores();
  const { start, end } = getDayBounds(day);
  const query = useQuery({
    queryKey: ['matches', start, dataVersion],
    queryFn: () => getMatchesBetween(start, end),
  });
  const data = useMemo(
    () => query.data && withLiveScores(query.data, live, Date.now()),
    [query.data, live],
  );
  return { ...query, data };
}

/** One game, with its live score on top while it is on. */
export function useMatch(id: string) {
  const { dataVersion } = useSync();
  const live = useLiveScores();
  const query = useQuery({
    queryKey: ['match', id, dataVersion],
    queryFn: () => getMatch(id),
  });
  const data = useMemo(
    () => query.data && withLiveScore(query.data, live, Date.now()),
    [query.data, live],
  );
  return { ...query, data };
}

export function useTransfers(competition: CompetitionSlug) {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: ['transfers', competition, dataVersion],
    queryFn: () => getTransfers(competition),
  });
}

export function useHasTransfers(competition: CompetitionSlug): boolean {
  const { dataVersion } = useSync();
  const { data } = useQuery({
    queryKey: ['transferCount', competition, dataVersion],
    queryFn: () => countTransfers(competition),
  });
  return (data ?? 0) > 0;
}

export function useStandings(competition: CompetitionSlug) {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: ['standings', competition, dataVersion],
    queryFn: () => getStandings(competition),
  });
}

/** The stages of a cup or state championship; empty elsewhere. */
export function usePhases(competition: CompetitionSlug) {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: ['phases', competition, dataVersion],
    queryFn: () => getPhases(competition),
  });
}

/** Every game of one competition, live scores on top. */
export function useCompetitionMatches(
  competition: CompetitionSlug,
  enabled = true,
) {
  const { dataVersion } = useSync();
  const live = useLiveScores();
  const query = useQuery({
    queryKey: ['competitionMatches', competition, dataVersion],
    queryFn: () => getCompetitionMatches(competition),
    enabled,
  });
  const data = useMemo(
    () => query.data && withLiveScores(query.data, live, Date.now()),
    [query.data, live],
  );
  return { ...query, data };
}

/** The first and the next game of these competitions, from `fromMs` on. */
export function useCompetitionStarts(
  competitions: CompetitionSlug[],
  fromMs: number,
) {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: [
      'competitionStarts',
      competitions.join(','),
      fromMs,
      dataVersion,
    ],
    queryFn: () => getCompetitionStarts(competitions, fromMs),
    enabled: competitions.length > 0,
  });
}

/** The clubs of each of these competitions. */
export function useTeamsOf(competitions: CompetitionSlug[]) {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: ['teamsOf', competitions.join(','), dataVersion],
    queryFn: () => getTeamsOf(competitions),
    enabled: competitions.length > 0,
  });
}

/** The competitions with phases (cups, state championships). */
export function usePhasedCompetitions() {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: ['phasedCompetitions', dataVersion],
    queryFn: getPhasedCompetitions,
  });
}

/** A motorsport series' standings tables (drivers, teams…). */
export function useRankings(competition: CompetitionSlug) {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: ['rankings', competition, dataVersion],
    queryFn: () => getRankings(competition),
  });
}

export function useDaySessions(day: Date) {
  const { dataVersion } = useSync();
  const { start, end } = getDayBounds(day);
  return useQuery({
    queryKey: ['sessions', start, dataVersion],
    queryFn: () => getSessionsBetween(start, end),
  });
}

export function useNextSessions(
  fromMs: number,
  competitions: CompetitionSlug[],
  enabled: boolean,
  limit = NEXT_MATCHES_LIMIT,
) {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: [
      'nextSessions',
      fromMs,
      competitions.join(','),
      limit,
      dataVersion,
    ],
    queryFn: () => getNextSessions(fromMs, limit, competitions),
    enabled,
  });
}

export function useGrandPrix(grandPrixId: string) {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: ['grandPrix', grandPrixId, dataVersion],
    queryFn: () => getGrandPrix(grandPrixId),
  });
}

/** Per competition, its latest game and how many are still to play. */
export function useSeasonActivity() {
  const { dataVersion } = useSync();
  return useQuery({
    queryKey: ['seasonActivity', dataVersion],
    queryFn: getSeasonActivity,
  });
}
