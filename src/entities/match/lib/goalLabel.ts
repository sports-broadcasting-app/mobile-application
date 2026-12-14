import type { Sport } from '@/shared/api/snapshot';

/**
 * What a score going up is called, by sport and by how much it went up:
 * "GOL!", a set, the NFL's touchdown or field goal. Null where the score
 * moves all the time (basketball) and a label on every change would be
 * noise.
 */
export function goalLabel(sport: Sport, diff: number): string | null {
  if (diff <= 0) return null;
  switch (sport) {
    case 'futebol':
      return diff > 1 ? `${diff} GOLS!` : 'GOL!';
    case 'volei':
      return 'SET!';
    case 'futebol-americano':
      if (diff >= 6) return 'TOUCHDOWN!';
      if (diff === 3) return 'FIELD GOAL!';
      if (diff === 2) return 'SAFETY!';
      return `+${diff}`;
    case 'basquete':
    case 'automobilismo':
      return null;
  }
}
