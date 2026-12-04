import type { CompetitionSlug, Sport } from '@/shared/api/snapshot';
import { getCompetition, getSport } from '@/shared/config/competitions';

export interface SportChip {
  /** The competition when it is the sport's only one, else the sport. */
  value: CompetitionSlug | Sport;
  label: string;
  sport: Sport;
}

/**
 * One chip per sport, as the Home and the Standings show them: named after
 * the competition when it is the sport's only one ("NFL"), after the sport
 * when it has more ("Vôlei", which opens its competitions).
 */
export function sportChips(
  sports: Sport[],
  competitionsOf: (sport: Sport) => CompetitionSlug[],
): SportChip[] {
  return sports.map((sport) => {
    const [only, ...others] = competitionsOf(sport);
    return only && others.length === 0
      ? { value: only, label: getCompetition(only).label, sport }
      : { value: sport, label: getSport(sport).name, sport };
  });
}
