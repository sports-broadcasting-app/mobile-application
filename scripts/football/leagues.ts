import type {
  CompetitionSlug,
  StandingsCut,
} from '../../src/shared/api/snapshot';
import type { AllGamesOn } from '../broadcasts.ts';
import type { LeaguePhase } from './parseGe.ts';

/**
 * A football league ge covers with its table service, in round-robin format
 * only ("Pontos Corridos": one table, numbered rounds). Adding one here is
 * all it takes for it to be collected, published and shown by the app
 * (1.6+): teams, rounds, standings, broadcasters, goals and red cards. A
 * league whose ge phase is anything else (groups, knockouts) is refused by
 * the collector, with a warning, and left out.
 */
export interface FootballLeague {
  slug: CompetitionSlug;
  /** Full name, for titles: "Brasileirão Série A". */
  name: string;
  /** Short name, for chips and cards: "Brasileirão". */
  label: string;
  /** The championship page on ge, which names the table service ids. */
  pageUrl: string;
  /**
   * Lines across the table, after a position: only what holds every season
   * (relegation places), not the yearly qualification spots.
   */
  cuts: StandingsCut[];
  /** A league phase read even after ge moves on to the knockouts. */
  leaguePhase?: LeaguePhase;
  /**
   * Channels that show every game of the league in Brazil (who holds all
   * the rights), added to each game after ge's ones, with the article that
   * says so. Only when it is true for every game.
   */
  allGamesOn?: AllGamesOn;
  /**
   * The league at football-data.org (lookup table "competition codes"),
   * the score of games ge does not follow live. Its free plan has 12
   * leagues; one without a code just has ge's scores.
   */
  footballDataCode?: string;
}

/** Every football league collected, in display order. */
export const FOOTBALL_LEAGUES: FootballLeague[] = [
  {
    slug: 'serie-a',
    footballDataCode: 'BSA',
    name: 'Brasileirão Série A',
    label: 'Brasileirão',
    pageUrl: 'https://ge.globo.com/futebol/brasileirao-serie-a/',
    // 20 teams; the last 4 go down.
    cuts: [{ after: 16, label: 'Rebaixamento', below: true }],
  },
  {
    slug: 'premier-league',
    footballDataCode: 'PL',
    name: 'Premier League',
    label: 'Premier League',
    pageUrl:
      'https://ge.globo.com/futebol/futebol-internacional/futebol-ingles/',
    // 20 teams; the last 3 go down.
    cuts: [{ after: 17, label: 'Rebaixamento', below: true }],
    allGamesOn: {
      // Disney holds the rights to 2030/31; ge lists ESPN/Disney+ only on
      // the games with a page, CazéTV (one a round) comes from YouTube.
      channels: ['Disney+'],
      source:
        'https://www.diariodepernambuco.com.br/esportes-dp/internacional/2026/08/11721857-onde-assistir-a-premier-league-2026-27-veja-a-divisao-de-transmissoes.html',
    },
  },
  {
    slug: 'la-liga',
    footballDataCode: 'PD',
    name: 'La Liga',
    label: 'La Liga',
    pageUrl:
      'https://ge.globo.com/futebol/futebol-internacional/futebol-espanhol/',
    // 20 teams; the last 3 go down.
    cuts: [{ after: 17, label: 'Rebaixamento', below: true }],
  },
  {
    // Not "serie-a": that slug is the Brasileirão's.
    slug: 'italiano',
    footballDataCode: 'SA',
    name: 'Campeonato Italiano',
    label: 'Italiano',
    pageUrl:
      'https://ge.globo.com/futebol/futebol-internacional/futebol-italiano/',
    // 20 teams; the last 3 go down.
    cuts: [{ after: 17, label: 'Rebaixamento', below: true }],
  },
  {
    slug: 'champions-league',
    footballDataCode: 'CL',
    name: 'Champions League',
    label: 'Champions',
    pageUrl:
      'https://ge.globo.com/futebol/futebol-internacional/liga-dos-campeoes/',
    // 36 teams: the top 8 go to the round of 16, 9th to 24th to the playoffs.
    cuts: [
      { after: 8, label: 'Oitavas' },
      { after: 24, label: 'Playoffs' },
    ],
    leaguePhase: { slugStart: 'primeira-fase', rounds: 8 },
    allGamesOn: {
      // TNT Sports holds the rights to 2031; HBO Max streams all 204 games.
      channels: ['HBO Max'],
      source:
        'https://maquinadoesporte.com.br/midia/tnt-sports-transmite-31-jogos-da-champions-league-2026-2027-no-youtube/',
    },
  },
];
