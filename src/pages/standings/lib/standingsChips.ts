import type { CompetitionSlug, Sport } from '@/shared/api/snapshot';
import {
  getCompetition,
  isCompetitionSlug,
} from '@/shared/config/competitions';
import {
  sportChips,
  type SportChip,
} from '@/entities/competition/lib/sportChips';

export interface StandingsChip {
  value: CompetitionSlug | Sport;
  label: string;
  sport?: Sport;
}

/**
 * The chips above the table, as on the Home: one per sport (named after the
 * competition when it is the only one); a sport with more opens its own row,
 * ‹ · Superliga M · Superliga F, and the picked one again (or ‹) goes back.
 * A table is always shown, so opening a sport shows its first competition.
 */
export function standingsChipRow(
  competition: CompetitionSlug,
  open: boolean,
  sports: Sport[],
  competitionsOf: (sport: Sport) => CompetitionSlug[],
): {
  options: StandingsChip[];
  /** The row of one sport's competitions, with the back chip. */
  split: boolean;
  sport: Sport;
  selected: CompetitionSlug | Sport;
  /** What a tap on `value` shows: the competition, and whether split. */
  pick: (value: CompetitionSlug | Sport) => {
    competition: CompetitionSlug;
    open: boolean;
  };
} {
  const { sport } = getCompetition(competition);
  const own = competitionsOf(sport);
  const split = open && own.length > 1;
  const options: StandingsChip[] = split
    ? own.map((slug) => ({ value: slug, label: getCompetition(slug).label }))
    : sportChips(sports, competitionsOf).map(
        ({ value, label, sport: each }: SportChip) => ({
          value,
          label,
          sport: each,
        }),
      );

  return {
    options,
    split,
    sport,
    selected: split || own.length <= 1 ? competition : sport,
    pick: (value) => {
      if (split) {
        return value === competition
          ? { competition, open: false }
          : {
              competition: isCompetitionSlug(value) ? value : competition,
              open: true,
            };
      }
      if (isCompetitionSlug(value)) return { competition: value, open: false };
      // A sport with several competitions: its row, on the one in view or
      // its first.
      const [first = competition] = competitionsOf(value);
      return {
        competition: value === sport ? competition : first,
        open: true,
      };
    },
  };
}
