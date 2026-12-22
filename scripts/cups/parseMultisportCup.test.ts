import {
  knockoutLabel,
  legsOf,
  parseMultisportCupPage,
  tieWinner,
  toCupStatus,
  toCuts,
} from './parseMultisportCup';
import type { KnockoutTie, Match } from '../../src/shared/api/snapshot';

const NOW = Date.parse('2027-03-10T12:00:00-03:00');

const club = (id: number, name: string, abbreviation: string) => ({
  id,
  name,
  popularName: name,
  abbreviation,
  badge: `https://s.sde.globo.com/${abbreviation}.svg`,
});
const FLA = club(262, 'Flamengo', 'FLA');
const VAS = club(267, 'Vasco', 'VAS');
const FLU = club(266, 'Fluminense', 'FLU');
const BOT = club(263, 'Botafogo', 'BOT');

const row = (
  order: number,
  team: object,
  points: number,
  range: { name: string; initialPosition: number; finalPosition: number },
) => ({
  order,
  classificationRange: range,
  standingColumns: [
    { slug: 'pontos', value: points },
    { slug: 'jogos', value: 3 },
    { slug: 'vitorias', value: points / 3 },
    { slug: 'empates', value: 0 },
    { slug: 'derrotas', value: 3 - points / 3 },
    { slug: 'gols-pro', value: 5 },
    { slug: 'gols-contra', value: 2 },
  ],
  contestant: { label: 'x', contestantData: team },
});

const QUARTAS = { name: 'Semifinal', initialPosition: 1, finalPosition: 1 };
const FORA = { name: 'Eliminados', initialPosition: 2, finalPosition: 2 };

const game = (
  id: number,
  startDate: string,
  home: object,
  away: object,
  extra: object = {},
) => ({
  match: {
    id,
    startDate,
    startHour: '16:00:00',
    moment: 'FUTURE',
    firstContestant: home,
    secondContestant: away,
    scoreboard: null,
    location: { popularName: 'Maracanã' },
    liveWatchSources: [{ name: 'Globo' }],
    ...extra,
  },
});

const context = {
  getStandingData: {
    body: {
      standings: {
        championshipEdition: {
          name: 'Campeonato Carioca 2027',
          slug: 'campeonato-carioca-2027',
          championship: { slug: 'campeonato-carioca' },
        },
        sport: { slug: 'futebol' },
        category: { slug: 'futebol-masculino' },
        modality: { slug: 'futebol-de-campo' },
        multisportStandings: [
          {
            phase: {
              name: 'Taça Guanabara',
              slug: 'taca-guanabara-carioca-2027',
              type: 'Pontos Corridos Grupado',
              actual: false,
            },
            standing: [
              {
                __typename: 'GroupedRoundRobinStandingData',
                name: 'Grupo A',
                ratings: [row(1, FLA, 9, QUARTAS), row(2, VAS, 3, FORA)],
              },
              {
                __typename: 'GroupedRoundRobinStandingData',
                name: 'Grupo B',
                ratings: [row(1, FLU, 6, QUARTAS), row(2, BOT, 0, FORA)],
              },
            ],
          },
          {
            phase: {
              name: 'Final',
              slug: 'final-carioca-2027',
              type: 'Mata-Mata',
              format: 'Dois Jogos',
              actual: true,
            },
            standing: [
              {
                __typename: 'KnockoutStandingData',
                brackets: [
                  {
                    id: 9001,
                    name: 'Final',
                    contestants: [
                      { label: '1º A', contestantData: FLA },
                      { label: '1º B', contestantData: FLU },
                    ],
                    events: [
                      game(501, '2027-03-07', FLA, FLU, {
                        moment: 'PAST',
                        scoreboard: { home: 1, away: 0, penalty: null },
                      }),
                      game(502, '2027-03-14', FLU, FLA),
                    ],
                  },
                  {
                    id: 9002,
                    name: 'Disputa do 3º lugar',
                    contestants: [
                      { label: 'Perdedor semi 1', contestantData: null },
                      { label: 'Perdedor semi 2', contestantData: null },
                    ],
                    // ge lists games before the draw with id 0.
                    events: [game(0, '2027-03-14', VAS, BOT)],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  },
};

const page = (data: object = context) =>
  `<html><script id="tabela-context" type="application/json">${JSON.stringify(data)}</script></html>`;

describe('parseMultisportCupPage', () => {
  const parsed = parseMultisportCupPage(page(), 'carioca', NOW);

  it('reads the season and the filter of the matches service', () => {
    expect(parsed.season).toBe('2027');
    expect(parsed.filter).toEqual({
      championshipSlug: 'campeonato-carioca',
      championshipEditionSlug: 'campeonato-carioca-2027',
      sportSlug: 'futebol',
      modalitySlug: 'futebol-de-campo',
      categorySlug: 'futebol-masculino',
    });
  });

  it('keeps each phase in order, with its kind and the current one', () => {
    expect(
      parsed.phases.map(({ slug, kind, current, legs }) => ({
        slug,
        kind,
        current,
        legs,
      })),
    ).toEqual([
      {
        slug: 'taca-guanabara-carioca-2027',
        kind: 'table',
        current: false,
        legs: undefined,
      },
      { slug: 'final-carioca-2027', kind: 'knockout', current: true, legs: 2 },
    ]);
  });

  it('tags the rows with their phase and group, and draws the lines', () => {
    expect(parsed.standings).toHaveLength(4);
    expect(parsed.standings[0]).toMatchObject({
      teamId: '262',
      position: 1,
      points: 9,
      scoredFor: 5,
      group: 'Grupo A',
      phase: 'taca-guanabara-carioca-2027',
    });
    expect(parsed.phases[0]!.cuts).toEqual([{ after: 1, label: 'Semifinal' }]);
    expect(parsed.cuts).toEqual([{ after: 1, label: 'Semifinal' }]);
    // A group plays everyone once when ge gives no round count.
    expect(parsed.phases[0]!.rounds).toBe(1);
  });

  it('takes the knockout games from the bracket', () => {
    expect(parsed.matches.map((m) => m.id)).toEqual(['501', '502']);
    const [first, second] = parsed.matches;
    expect(first).toMatchObject({
      roundLabel: 'Final · Ida',
      status: 'finished',
      homeScore: 1,
      awayScore: 0,
      channels: ['TV Globo'],
      venue: 'Maracanã',
      phase: 'final-carioca-2027',
      startsAt: '2027-03-07T16:00:00-03:00',
    });
    expect(second).toMatchObject({
      roundLabel: 'Final · Volta',
      status: 'scheduled',
      homeScore: null,
    });
  });

  it('keeps the words for sides not decided yet', () => {
    const ties = parsed.phases[1]!.ties!;
    expect(ties[0]).toMatchObject({
      id: '9001',
      home: { teamId: '262', label: null },
      away: { teamId: '266', label: null },
      matchIds: ['501', '502'],
    });
    expect(ties[1]).toMatchObject({
      home: { teamId: null, label: 'Perdedor semi 1' },
      matchIds: [],
    });
  });

  it('throws when the page has no phases', () => {
    const empty = structuredClone(context);
    empty.getStandingData.body.standings.multisportStandings = [];
    expect(() => parseMultisportCupPage(page(empty), 'carioca', NOW)).toThrow(
      'no phase',
    );
  });
});

describe('cup helpers', () => {
  it('reads the number of legs and names them', () => {
    expect(legsOf('Dois Jogos')).toBe(2);
    expect(legsOf('Um jogo')).toBe(1);
    expect(legsOf(null)).toBe(1);
    expect(knockoutLabel('Quartas', 1, 1)).toBe('Quartas');
    expect(knockoutLabel('Quartas', 2, 2)).toBe('Quartas · Volta');
  });

  it('gives a game without ge moment a status by the clock', () => {
    const start = '2027-03-10T11:00:00-03:00';
    expect(toCupStatus('PAST', start, NOW)).toBe('finished');
    expect(toCupStatus('NOW', start, NOW)).toBe('live');
    expect(toCupStatus(null, start, NOW)).toBe('live');
    expect(toCupStatus(null, '2027-03-10T13:00:00-03:00', NOW)).toBe(
      'scheduled',
    );
    expect(toCupStatus(null, '2027-03-10T09:00:00-03:00', NOW)).toBe(
      'finished',
    );
  });

  it('draws a line under the top zone and over the bottom one', () => {
    const zone = (
      name: string,
      initialPosition: number,
      finalPosition: number,
    ) => ({
      classificationRange: { name, initialPosition, finalPosition },
    });
    const rows = [
      zone('Quartas', 1, 2),
      zone('Quartas', 1, 2),
      zone('Meio', 3, 3),
      zone('Rebaixados', 4, 4),
    ];
    expect(toCuts(rows)).toEqual([
      { after: 2, label: 'Quartas' },
      { after: 3, label: 'Rebaixados', below: true },
    ]);
  });
});

describe('tieWinner', () => {
  const match = (
    id: string,
    home: string,
    away: string,
    homeScore: number | null,
    awayScore: number | null,
    extra: Partial<Match> = {},
  ): Match => ({
    id,
    competition: 'carioca',
    startsAt: '2027-03-07T16:00:00-03:00',
    round: null,
    roundLabel: 'Final',
    homeTeamId: home,
    awayTeamId: away,
    status: 'finished',
    homeScore,
    awayScore,
    setScores: [],
    channels: [],
    venue: null,
    city: null,
    ...extra,
  });
  const tie: KnockoutTie = {
    id: '1',
    name: 'Final',
    home: { teamId: 'a', label: null },
    away: { teamId: 'b', label: null },
    matchIds: ['1', '2'],
    winnerTeamId: null,
  };
  const byId = (...matches: Match[]) => new Map(matches.map((m) => [m.id, m]));

  it('adds the goals of both legs per club', () => {
    expect(
      tieWinner(
        tie,
        byId(match('1', 'a', 'b', 1, 0), match('2', 'b', 'a', 2, 0)),
      ),
    ).toBe('b');
  });

  it('goes to the penalties of the last game on a level aggregate', () => {
    expect(
      tieWinner(
        tie,
        byId(
          match('1', 'a', 'b', 1, 0),
          match('2', 'b', 'a', 1, 0, { penalties: { home: 3, away: 4 } }),
        ),
      ),
    ).toBe('a');
  });

  it('waits for every game to be over', () => {
    expect(
      tieWinner(
        tie,
        byId(
          match('1', 'a', 'b', 1, 0),
          match('2', 'b', 'a', null, null, { status: 'scheduled' }),
        ),
      ),
    ).toBeNull();
  });
});
