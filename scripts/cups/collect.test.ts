import { addCupChannels, collectCup } from './collect';
import { CUPS, type Cup } from './cups';
import { parseTableCupPage, parseTableCupPhase } from './parseTableCup';
import type { SourceIO } from '../source';
import type { CompetitionData } from '../../src/shared/api/snapshot';
import { buildCupCompetition } from '../../src/test/fixtures';

const NOW = Date.parse('2027-01-20T12:00:00-03:00');

/** Saved pages by fixture name; anything else is missing. */
function fakeIO(files: Record<string, string>): SourceIO & { asked: string[] } {
  const asked: string[] = [];
  const read = (fixture: string) => {
    asked.push(fixture);
    return files[fixture] ?? null;
  };
  return {
    offline: true,
    asked,
    get: async (_url, fixture) => {
      const text = read(fixture);
      if (text === null) throw new Error(`missing ${fixture}`);
      return text;
    },
    find: async (_url, fixture) => read(fixture),
    post: async (_url, _body, fixture) => read(fixture),
  };
}

const club = (id: number, name: string) => ({
  id,
  name,
  popularName: name,
  abbreviation: name.slice(0, 3).toUpperCase(),
  badge: null,
});
const FLA = club(262, 'Flamengo');
const VAS = club(267, 'Vasco');

const row = (order: number, team: object) => ({
  order,
  standingColumns: [{ slug: 'pontos', value: 3 * (2 - order) }],
  contestant: { contestantData: team },
});

const carioca = (): Cup => CUPS.find((cup) => cup.slug === 'carioca')!;

const multisportPage = JSON.stringify({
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
              slug: 'tg',
              type: 'Pontos Corridos',
              actual: false,
            },
            totalRounds: 1,
            standing: [
              {
                __typename: 'RoundRobinStandingData',
                standings: [row(1, FLA), row(2, VAS)],
              },
            ],
          },
          {
            phase: {
              name: 'Final',
              slug: 'final',
              type: 'Mata-Mata',
              format: 'Um jogo',
              actual: true,
            },
            standing: [
              {
                brackets: [
                  {
                    id: 1,
                    name: 'Final',
                    contestants: [
                      { contestantData: FLA },
                      { contestantData: VAS },
                    ],
                    events: [
                      {
                        match: {
                          id: 900,
                          startDate: '2027-01-25',
                          startHour: '16:00:00',
                          moment: 'FUTURE',
                          firstContestant: FLA,
                          secondContestant: VAS,
                          liveWatchSources: [],
                        },
                      },
                    ],
                  },
                ],
              },
            ],
          },
          // A phase ge has not reached: never asked.
          {
            phase: {
              name: 'Taça Rio',
              slug: 'tr',
              type: 'Pontos Corridos',
              actual: false,
            },
            totalRounds: 3,
            standing: [],
          },
        ],
      },
    },
  },
});

const roundAnswer = JSON.stringify({
  data: {
    multisportMatchesByPhase: [
      {
        match: {
          id: 800,
          startDate: '2027-01-14',
          startHour: '21:30:00',
          moment: 'PAST',
          firstContestant: FLA,
          secondContestant: VAS,
          scoreboard: { home: 2, away: 1 },
          location: { popularName: 'Maracanã' },
          liveWatchSources: [{ name: 'Band' }],
        },
      },
    ],
  },
});

describe('collectCup (multisport)', () => {
  it('joins the table rounds and the knockout games, phase by phase', async () => {
    const io = fakeIO({
      'carioca-classificacao.html': `<script id="tabela-context">${multisportPage}</script>`,
      'carioca-tg-rodada-1.json': roundAnswer,
      'carioca-final-rodada-1.json': 'never asked',
    });
    const data = await collectCup(carioca(), io, NOW);

    expect(io.asked).toEqual([
      'carioca-classificacao.html',
      'carioca-tg-rodada-1.json',
    ]);
    expect(data).toMatchObject({
      slug: 'carioca',
      sport: 'futebol',
      name: 'Campeonato Carioca',
      label: 'Carioca',
      season: '2027',
      offer: 'Estaduais',
    });
    expect(data.matches.map((m) => [m.id, m.phase, m.roundLabel])).toEqual([
      ['800', 'tg', '1ª rodada'],
      ['900', 'final', 'Final'],
    ]);
    expect(data.phases?.map((p) => [p.slug, p.kind, p.current])).toEqual([
      ['tg', 'table', false],
      ['final', 'knockout', true],
      ['tr', 'table', false],
    ]);
    // The collector's own bookkeeping never reaches the file.
    expect(data.phases?.[0]).not.toHaveProperty('rounds');
  });

  it('keeps broadcasters a later answer leaves out', async () => {
    const io = fakeIO({
      'carioca-classificacao.html': `<script id="tabela-context">${multisportPage}</script>`,
    });
    const previous = {
      slug: 'carioca',
      matches: [{ id: '900', channels: ['TV Globo'] }],
    } as unknown as CompetitionData;
    const data = await collectCup(carioca(), io, NOW, previous);
    expect(data.matches.find((m) => m.id === '900')?.channels).toEqual([
      'TV Globo',
    ]);
  });
});

const copa = (): Cup => CUPS.find((cup) => cup.slug === 'copa-do-brasil')!;

const tablePage = `<script>var x = { tUUID: "11c5766c-f8f6-4e1b-b5e0-7309f67b54e9" };
"edicao":{"slug":"copa-do-brasil-2027","nome":"Copa do Brasil 2027"},
"fases_navegacao":[{"slug":"primeira-fase","nome":"Primeira fase","atual":true},{"slug":"final","nome":"Final","atual":false}]</script>`;

const team = (id: number, nome: string) => ({
  id,
  nome_popular: nome,
  sigla: nome.slice(0, 3).toUpperCase(),
  escudo: null,
});

const firstPhase = JSON.stringify({
  max_jogos_chaves: 1,
  secao: [
    {
      chave: [
        {
          id: 77375,
          nome: 'Primeira fase 1',
          jogos: [
            {
              id: 360649,
              equipes: {
                mandante: team(326, 'Maringá'),
                visitante: team(9140, 'Retrô'),
              },
              data_realizacao: '2027-01-14',
              hora_realizacao: '19:00',
              placar_oficial_mandante: 1,
              placar_oficial_visitante: 1,
              placar_penaltis_mandante: 5,
              placar_penaltis_visitante: 4,
              jogo_ja_comecou: true,
              sede: { nome_popular: 'Willie Davids' },
              transmissao: { url: 'https://ge.globo.com/jogo/360649' },
            },
          ],
        },
      ],
    },
  ],
});

const finalPhase = JSON.stringify({
  max_jogos_chaves: 1,
  secao: [
    {
      chave: [
        {
          id: 77268,
          nome: 'Final',
          jogos: [
            {
              id: null,
              equipes: {
                mandante: { label: 'Venc. Semifinal 1 ou 2' },
                visitante: { label: 'Venc. Semifinal 1 ou 2' },
              },
              data_realizacao: '',
              hora_realizacao: '',
            },
          ],
        },
      ],
    },
  ],
});

describe('collectCup (table service)', () => {
  it('reads every phase, its ties and who went through', async () => {
    const io = fakeIO({
      'copa-do-brasil-tabela.html': tablePage,
      'copa-do-brasil-fase-primeira-fase.json': firstPhase,
      'copa-do-brasil-fase-final.json': finalPhase,
    });
    const data = await collectCup(copa(), io, NOW);

    expect(data.season).toBe('2027');
    expect(data.offer).toBeUndefined();
    expect(data.matches).toHaveLength(1);
    expect(data.matches[0]).toMatchObject({
      id: '360649',
      status: 'finished',
      penalties: { home: 5, away: 4 },
      phase: 'primeira-fase',
      roundLabel: 'Primeira fase',
    });
    const [first, final] = data.phases!;
    expect(first!.ties![0]).toMatchObject({
      matchIds: ['360649'],
      winnerTeamId: '326',
    });
    expect(final!.ties![0]).toMatchObject({
      home: { teamId: null, label: 'Venc. Semifinal 1 ou 2' },
      matchIds: [],
      winnerTeamId: null,
    });
  });

  it('fails on a page without the table', () => {
    expect(() => parseTableCupPage('<html></html>')).toThrow('table ids');
  });

  it('fails on an answer without ties', () => {
    expect(() =>
      parseTableCupPhase('{}', 'copa-do-brasil', { slug: 'x', name: 'X' }, NOW),
    ).toThrow('no ties');
  });
});

describe('addCupChannels', () => {
  const { matches } = buildCupCompetition();

  it('adds the every-game channels to the phases they are for only', () => {
    const result = addCupChannels(matches, {
      channels: ['HBO Max'],
      source: 'https://example.com/',
      phaseStart: 'taca',
    });
    expect(result.map((m) => [m.phase, m.channels])).toEqual([
      ['taca-guanabara', ['HBO Max']],
      ['final', []],
      ['final', ['TV Globo']],
    ]);
  });

  it('adds them to every game without a phase start, once', () => {
    const allGamesOn = { channels: ['TV Globo'], source: 'https://x.com/' };
    expect(addCupChannels(matches, allGamesOn).map((m) => m.channels)).toEqual([
      ['TV Globo'],
      ['TV Globo'],
      ['TV Globo'],
    ]);
    expect(addCupChannels(matches, undefined)).toBe(matches);
  });

  it.each([
    ['paulista', ['HBO Max'], 'primeira-fase'],
    ['carioca', ['Premiere'], 'taca-guanabara'],
    ['paranaense', ['FPF TV'], undefined],
  ])('puts the 2027 every-game channels on the %s', (slug, channels, start) => {
    const cup = CUPS.find((c) => c.slug === slug);
    expect(cup?.allGamesOn?.channels).toEqual(channels);
    expect(cup?.allGamesOn?.phaseStart).toBe(start);
    expect(cup?.allGamesOn?.source).toMatch(/^https:\/\//);
  });
});
