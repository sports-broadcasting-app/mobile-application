import type { CompetitionSlug, Sport } from '@/shared/api/snapshot';
import {
  getCompetition,
  isCompetitionSlug,
} from '@/shared/config/competitions';
import type { CompetitionFilter } from '../model/CompetitionContext';
import { sportChips } from './sportChips';

export interface CompetitionChip {
  value: CompetitionFilter;
  label: string;
  sport?: Sport;
}

export interface CompetitionChipRowInput {
  /** What the screen shows: a competition, a sport, or "todos". */
  value: CompetitionFilter;
  /** The sport whose competitions are open in the row, if any. */
  open: Sport | null;
  /**
   * A "Todos" chip and sports as values (the Home filter). Without it the
   * value is always one competition (a table to show).
   */
  allowAll: boolean;
  sports: Sport[];
  competitionsOf: (sport: Sport) => CompetitionSlug[];
}

export interface CompetitionChipRow {
  options: CompetitionChip[];
  /** The row of one sport's competitions, behind the back chip. */
  split: boolean;
  /** The sport of the open row (for remounting it scrolled to its start). */
  sport: Sport | null;
  selected: CompetitionFilter;
  /** A tap on a chip: the new value and the sport left open. */
  pick: (chip: CompetitionFilter) => {
    value: CompetitionFilter;
    open: Sport | null;
  };
  /** The back chip: the sports again. */
  back: () => { value: CompetitionFilter; open: null };
}

const sportOf = (value: CompetitionFilter, sports: Sport[]): Sport | null => {
  if (value === 'todos') return null;
  if (isCompetitionSlug(value)) return getCompetition(value).sport;
  return sports.find((sport) => sport === value) ?? null;
};

/**
 * The sport whose row the Home shows for a filter: the filter's own sport,
 * when it has 2+ competitions. The Home's row follows its filter, so a pick
 * made in the Standings opens it there too.
 */
export function openFor(
  value: CompetitionFilter,
  sports: Sport[],
  competitionsOf: (sport: Sport) => CompetitionSlug[],
): Sport | null {
  const sport = sportOf(value, sports);
  return sport && competitionsOf(sport).length > 1 ? sport : null;
}

/**
 * The one chip row of the Home and the Standings. One chip per sport (named
 * after its competition when it is the only one, see `sportChips`); a sport
 * with 2+ opens its competitions behind a back chip. A tap on what is
 * picked goes one step back: a competition to its sport (on the Standings,
 * which always keep a competition, to the sports row), and on the Home a
 * sport chip to "Todos".
 */
export function competitionChipRow({
  value,
  open,
  allowAll,
  sports,
  competitionsOf,
}: CompetitionChipRowInput): CompetitionChipRow {
  const own = open ? competitionsOf(open) : [];
  const split = open !== null && own.length > 1;
  const sport = sportOf(value, sports);

  const options: CompetitionChip[] = split
    ? own.map((slug) => ({ value: slug, label: getCompetition(slug).label }))
    : [
        ...(allowAll ? [{ value: 'todos' as const, label: 'Todos' }] : []),
        ...sportChips(sports, competitionsOf),
      ];

  // The sports row lights the value's sport chip (the competition itself
  // when the sport has only it).
  const selected: CompetitionFilter =
    split || value === 'todos' || !sport || competitionsOf(sport).length <= 1
      ? value
      : sport;

  return {
    options,
    split,
    sport: open,
    selected,
    pick: (chip) => {
      if (split && open) {
        if (chip !== value) return { value: chip, open };
        // The picked one again.
        return allowAll ? { value: open, open } : { value, open: null };
      }
      // The Home: the chip in use again lets go of it, back to everything.
      if (allowAll && chip === selected && chip !== 'todos') {
        return { value: 'todos', open: null };
      }
      if (chip === 'todos' || isCompetitionSlug(chip)) {
        return { value: chip, open: null };
      }
      // A sport with several competitions opens them.
      if (allowAll) return { value: chip, open: chip };
      const [first = value] = competitionsOf(chip);
      return { value: chip === sport ? value : first, open: chip };
    },
    back: () => ({ value: allowAll ? 'todos' : value, open: null }),
  };
}
