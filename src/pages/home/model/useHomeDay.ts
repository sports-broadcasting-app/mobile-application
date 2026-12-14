import { useCallback, useMemo } from 'react';
import type { CompetitionFilter } from '@/entities/competition/model/CompetitionContext';
import { useFavorites } from '@/entities/team/model/FavoritesContext';
import {
  sortForDisplay,
  useDayMatches,
  useDaySessions,
} from '@/shared/api/queries';
import type { CompetitionSlug, Match } from '@/shared/api/snapshot';
import { addDays } from '@/shared/lib/date';
import { buildSections } from '../lib/home';

/**
 * Everything the Jogos screen shows for one day: its games and sessions in
 * sections. Only that day: other days are a tap on
 * the strip away, and mixing them in read as if they were on the day picked.
 */
export function useHomeDay(
  today: Date,
  offset: number,
  filter: CompetitionFilter,
  scope: CompetitionSlug[],
) {
  const { favorites } = useFavorites();
  const day = addDays(today, offset);
  const { data: dayMatches } = useDayMatches(day);
  const { data: daySessions } = useDaySessions(day);

  // A favorite counts in its own competition only.
  const isFavoriteMatch = useCallback(
    (match: Match) => {
      const teamId = favorites[match.competition];
      return teamId === match.homeTeamId || teamId === match.awayTeamId;
    },
    [favorites],
  );
  const isFavoriteTeam = useCallback(
    (teamId: string) => Object.values(favorites).includes(teamId),
    [favorites],
  );

  const matches = useMemo(
    () =>
      sortForDisplay(
        (dayMatches ?? []).filter((match) => scope.includes(match.competition)),
        isFavoriteTeam,
      ),
    [dayMatches, scope, isFavoriteTeam],
  );
  const sessions = useMemo(
    () =>
      (daySessions ?? []).filter((session) =>
        scope.includes(session.competition),
      ),
    [daySessions, scope],
  );
  const sections = useMemo(
    () => buildSections({ filter, scope, matches, sessions, isFavoriteMatch }),
    [filter, scope, matches, sessions, isFavoriteMatch],
  );

  const total = matches.length + sessions.length;
  const loaded = dayMatches !== undefined && daySessions !== undefined;
  return {
    day,
    sections,
    isEmpty: loaded && total === 0,
    /** The day's games are still being read: the list shows placeholders. */
    loading: !loaded,
    isFavoriteMatch,
  };
}
