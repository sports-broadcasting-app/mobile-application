import { useCallback, useMemo } from 'react';
import type { CompetitionSlug, Sport } from '@/shared/api/snapshot';
import { useSeasonActivity } from '@/shared/api/queries';
import { getCompetition } from '@/shared/config/competitions';
import { useCompetition, type CompetitionFilter } from './CompetitionContext';
import { endedCompetitions, inSeason, seasonFilter } from '../lib/season';

/**
 * The followed competitions the Home and the Standings show: those still in
 * season (see `endedCompetitions`). A finished one stays followed and comes
 * back by itself once the source publishes its next season. The filter and
 * the Standings competition fall back when theirs is out of season.
 */
export function useSeasonCompetitions(now: number = Date.now()): {
  followed: CompetitionSlug[];
  followedSports: Sport[];
  followedIn: (sport: Sport) => CompetitionSlug[];
  filter: CompetitionFilter;
  competition: CompetitionSlug;
} {
  const context = useCompetition();
  const { data: activity } = useSeasonActivity();
  // In whole hours, so the lists stay the same object between renders.
  const hour = Math.floor(now / (60 * 60 * 1000));

  const followed = useMemo(
    () =>
      inSeason(
        context.followed,
        endedCompetitions(activity ?? [], hour * 60 * 60 * 1000),
      ),
    [context.followed, activity, hour],
  );
  const followedIn = useCallback(
    (sport: Sport) =>
      followed.filter((slug) => getCompetition(slug).sport === sport),
    [followed],
  );
  // In the order of every followed sport: the Brasileirão leaving must not
  // send football after the sports of the built-in competitions.
  const followedSports = useMemo(
    () =>
      context.followedSports.filter((sport) => followedIn(sport).length > 0),
    [context.followedSports, followedIn],
  );
  const [first = context.competition] = followed;

  return {
    followed,
    followedSports,
    followedIn,
    filter: seasonFilter(context.filter, followed),
    competition: followed.includes(context.competition)
      ? context.competition
      : first,
  };
}
