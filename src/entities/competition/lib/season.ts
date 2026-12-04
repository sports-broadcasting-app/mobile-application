import type { CompetitionSlug } from '@/shared/api/snapshot';
import type { SeasonActivity } from '@/shared/api/database';
import {
  getCompetition,
  isCompetitionSlug,
} from '@/shared/config/competitions';
import type { CompetitionFilter } from '../model/CompetitionContext';

/**
 * How long a competition stays on the Home and the Standings after its last
 * game: the final table for a couple of days, then it leaves until the
 * source publishes next season's games.
 */
export const SEASON_GRACE_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * Competitions whose season is over at `now`: nothing left to play and the
 * last game started over SEASON_GRACE_MS ago. Not the calendar year: the
 * Premier League, the NBA, the NFL and the Superligas cross it, and the
 * Brasileirão may end weeks before it. A competition with nothing saved is
 * not over (just added, or not loaded yet).
 */
export function endedCompetitions(
  activity: SeasonActivity[],
  now: number,
): Set<CompetitionSlug> {
  const pending = new Map<CompetitionSlug, number>();
  const lastStart = new Map<CompetitionSlug, number>();
  // Games and sessions come in separate rows: add them up.
  for (const row of activity) {
    pending.set(
      row.competition,
      (pending.get(row.competition) ?? 0) + row.pending,
    );
    lastStart.set(
      row.competition,
      Math.max(lastStart.get(row.competition) ?? 0, row.lastStartMs),
    );
  }
  const ended = new Set<CompetitionSlug>();
  for (const [slug, last] of lastStart) {
    if ((pending.get(slug) ?? 0) === 0 && now - last > SEASON_GRACE_MS) {
      ended.add(slug);
    }
  }
  return ended;
}

/**
 * The followed competitions still in season. When every one is over, all of
 * them: a screen never runs out of competitions.
 */
export function inSeason(
  followed: CompetitionSlug[],
  ended: Set<CompetitionSlug>,
): CompetitionSlug[] {
  const list = followed.filter((slug) => !ended.has(slug));
  return list.length > 0 ? list : followed;
}

/**
 * The Home filter as the in-season chips can show it: a competition out of
 * season means everything, a sport down to one competition that competition
 * (its chip carries the competition's name).
 */
export function seasonFilter(
  filter: CompetitionFilter,
  shown: CompetitionSlug[],
): CompetitionFilter {
  if (filter === 'todos') return filter;
  if (isCompetitionSlug(filter))
    return shown.includes(filter) ? filter : 'todos';
  const [only, ...others] = shown.filter(
    (slug) => getCompetition(slug).sport === filter,
  );
  if (!only) return 'todos';
  return others.length === 0 ? only : filter;
}
