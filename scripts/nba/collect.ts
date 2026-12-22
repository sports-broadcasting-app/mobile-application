import type { CompetitionData } from '../../src/shared/api/snapshot';
import type { SourceIO } from '../source.ts';
import {
  collectMultisport,
  type MultisportLeague,
} from '../multisport/collect.ts';

export const NBA: MultisportLeague = {
  slug: 'nba',
  sport: 'basquete',
  name: 'NBA',
  pageUrl: 'https://ge.globo.com/basquete/nba/classificacao/',
  // ge already uses the league codes (LAL, GSW, NYK).
  codes: {},
  matchLengthMs: 3 * 60 * 60 * 1000,
  // ge numbers every game day as a round; fans know the phase instead.
  roundLabel: (phase) => phase.name,
  knockoutRounds: 7,
  allGamesOn: {
    // ge lists only ESPN/Disney+ and Prime Video (~300 of 1,230 games);
    // the league's own pass streams every game in Brazil.
    channels: ['NBA League Pass'],
    source:
      'https://www.dgabc.com.br/Noticia/4353843/nba-tip-off-2026-onde-assistir-e-o-que-acompanhar-na-abertura-da-temporada',
  },
};

/**
 * NBA from ge: the regular season by conference, the play-in and the
 * best-of-seven playoff series. Offline, reads `nba-classificacao.html` and
 * `nba-{phase}-rodada-{n}.json`.
 */
export function collectNba(
  io: SourceIO,
  now = Date.now(),
  previous?: CompetitionData,
  options: { live?: boolean } = {},
): Promise<CompetitionData> {
  return collectMultisport(NBA, io, now, previous, options);
}
