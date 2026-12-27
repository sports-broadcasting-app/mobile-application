import type { CompetitionSlug } from '../../src/shared/api/snapshot';
import type { AllGamesOn } from '../broadcasts.ts';

/**
 * Channels that show every game of a cup in Brazil, or of its phases whose
 * slug starts with `phaseStart` (ge adds the edition: "primeira-fase-
 * paulista-2027"), when an article says so for those phases only.
 */
export interface CupAllGamesOn extends AllGamesOn {
  phaseStart?: string;
}

/**
 * Football competitions with phases: groups and knockouts (state
 * championships, Libertadores, Copa do Brasil). Each entry is its own
 * source (fallback per competition). The app (2.2 on) shows their
 * phases in Classificação; builds before it show the games and the tables.
 */
export interface Cup {
  slug: CompetitionSlug;
  name: string;
  /** Chips and match cards. */
  label: string;
  /** The ge championship page. */
  pageUrl: string;
  /**
   * Where ge keeps it: the "multisport" table (phases, groups and brackets
   * in the page, rounds from GraphQL) or the older table service (one
   * request per phase).
   */
  format: 'multisport' | 'table';
  /** Never followed by itself: offered with the others of the group. */
  offer?: string;
  /** Added after ge's channels to every game (of the phases named). */
  allGamesOn?: CupAllGamesOn;
}

/** The group the app offers once ("Os estaduais chegaram"). */
export const STATE_CHAMPIONSHIPS = 'Estaduais';

export const CUPS: Cup[] = [
  {
    slug: 'libertadores',
    name: 'Libertadores',
    label: 'Libertadores',
    pageUrl: 'https://ge.globo.com/futebol/libertadores/',
    format: 'multisport',
  },
  {
    slug: 'copa-do-brasil',
    name: 'Copa do Brasil',
    label: 'Copa do Brasil',
    pageUrl: 'https://ge.globo.com/futebol/copa-do-brasil/',
    format: 'table',
  },
  {
    slug: 'carioca',
    name: 'Campeonato Carioca',
    label: 'Carioca',
    pageUrl: 'https://ge.globo.com/rj/futebol/campeonato-carioca/',
    format: 'multisport',
    offer: STATE_CHAMPIONSHIPS,
    allGamesOn: {
      // 2027: Premiere shows the 36 games of the Taça Guanabara (24 only
      // there); the knockouts' channels were not announced. Check it each
      // season (Globo holds the rights to 2028).
      channels: ['Premiere'],
      source:
        'https://dgrj.com.br/esporte/onde-assistir-ao-carioca-2027-globo-sportv-premiere',
      phaseStart: 'taca-guanabara',
    },
  },
  {
    slug: 'paulista',
    name: 'Campeonato Paulista',
    label: 'Paulista',
    pageUrl: 'https://ge.globo.com/sp/futebol/campeonato-paulista/',
    format: 'multisport',
    offer: STATE_CHAMPIONSHIPS,
    allGamesOn: {
      // 2027: HBO Max streams the 64 games of the first phase (31 only
      // there); nothing was said of the knockouts. Check it each season.
      channels: ['HBO Max'],
      source:
        'https://www.cnnbrasil.com.br/esportes/futebol/campeonato-paulista/paulistao-2027-federacao-divulga-datas-e-horarios-dos-jogos-da-primeira-fase/',
      phaseStart: 'primeira-fase',
    },
  },
  {
    slug: 'mineiro',
    name: 'Campeonato Mineiro',
    label: 'Mineiro',
    pageUrl: 'https://ge.globo.com/mg/futebol/campeonato-mineiro/',
    format: 'multisport',
    offer: STATE_CHAMPIONSHIPS,
  },
  {
    slug: 'gaucho',
    name: 'Campeonato Gaúcho',
    label: 'Gaúcho',
    pageUrl: 'https://ge.globo.com/rs/futebol/campeonato-gaucho/',
    format: 'multisport',
    offer: STATE_CHAMPIONSHIPS,
  },
  {
    slug: 'paranaense',
    name: 'Campeonato Paranaense',
    label: 'Paranaense',
    pageUrl: 'https://ge.globo.com/pr/futebol/campeonato-paranaense/',
    format: 'multisport',
    offer: STATE_CHAMPIONSHIPS,
    allGamesOn: {
      // 2027: the federation's YouTube channel (FPF TV, also in the YouTube
      // matcher) shows every game of the 1ª Divisão; RIC one a round.
      channels: ['FPF TV'],
      source:
        'https://www.orlandogonzalez.com.br/2026/12/fpf-tv-transmitira-todos-os-jogos-do.html',
    },
  },
];
