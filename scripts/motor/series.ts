import type { CompetitionSlug } from '../../src/shared/api/snapshot';

/**
 * A motorsport series (sport `automobilismo`, "Esporte a motor" in the app):
 * sessions and where to watch them from the ge agenda. Adding one here is
 * all it takes for it to be collected, published in `series` and shown by
 * the app (1.6+), as long as ge lists its sessions under `modality`.
 */
export interface MotorSeries {
  slug: CompetitionSlug;
  /** Full name, for titles: "Fórmula 1". */
  name: string;
  /** Short name, for chips and cards: "F1". */
  label: string;
  /**
   * The modality ge gives the series' sessions in its agenda, also the end
   * of their championship name ("Grande Prêmio do Catar - Fórmula 1").
   */
  modality: string;
  /**
   * The ge page that links the drivers' and constructors' standings
   * (`geStandings.ts`). Without it the series has no table in the app.
   */
  standingsPage?: string;
}

/** Every motorsport series collected, in display order. */
export const MOTOR_SERIES: MotorSeries[] = [
  {
    slug: 'f1',
    name: 'Fórmula 1',
    label: 'F1',
    modality: 'Fórmula 1',
    standingsPage: 'https://ge.globo.com/motor/formula-1/',
  },
];
