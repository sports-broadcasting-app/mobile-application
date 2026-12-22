import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CompetitionData } from '../src/shared/api/snapshot';
import { collectFootballLeague } from './football/collect';
import { FOOTBALL_LEAGUES, type FootballLeague } from './football/leagues';
import { fixturesIO, type SourceIO } from './source';

const NOW = Date.parse('2026-11-12T20:00:00-03:00');

/** Pages in memory, keyed by fixture name; records what was asked. */
function memoryIO(files: Record<string, string>) {
  const asked: string[] = [];
  const page = (fixture: string) => {
    asked.push(fixture);
    return files[fixture] ?? null;
  };
  const io: SourceIO = {
    offline: true,
    get: async (_url, fixture) => {
      const body = page(fixture);
      if (body === null) throw new Error(`missing ${fixture}`);
      return body;
    },
    find: async (_url, fixture) => page(fixture),
    post: async (_url, _body, fixture) => page(fixture),
  };
  return { io, asked };
}

const tablePage = `<script>
  const contentResource = { tUUID: "d1a37fa4-e948-43a6-ba53-ab24ab3a45b1" }
  const fase = {"slug":"fase-unica-campeonato-brasileiro-2026","tipo":{"descricao":"Pontos Corridos"}};
  const classificacao = {"rodada":{"atual":35,"ultima":38}};
</script>`;

const team = (id: number, name: string, code: string, ordem: number) => ({
  ordem,
  equipe_id: id,
  nome_popular: name,
  sigla: code,
  escudo: null,
  pontos: 0,
  jogos: 0,
  vitorias: 0,
  empates: 0,
  derrotas: 0,
  gols_pro: 0,
  gols_contra: 0,
});

const round35 = JSON.stringify([
  {
    id: 346365,
    data_realizacao: '2026-11-14T18:30',
    equipes: {
      mandante: { id: 2305, nome_popular: 'Mirassol', sigla: 'MIR' },
      visitante: { id: 282, nome_popular: 'Atlético-MG', sigla: 'CAM' },
    },
    sede: { nome_popular: 'Maião' },
    transmissao: {
      url: 'https://ge.globo.com/jogo/mirassol-atletico-mg.ghtml',
      broadcast: { id: 'PRE_DIA' },
    },
    jogo_ja_comecou: false,
  },
]);

/** The pages of one league, under its own fixture names. */
const leaguePages = (slug: string, page = tablePage) => ({
  [`${slug}-tabela.html`]: page,
  [`${slug}-classificacao.json`]: JSON.stringify({
    classificacao: [
      team(2305, 'Mirassol', 'MIR', 1),
      team(282, 'Atlético-MG', 'CAM', 2),
    ],
  }),
  [`${slug}-rodada-35.json`]: round35,
  [`${slug}-jogo-346365.html`]:
    '<script>"liveWatchSources":[{"name":"Premiere"}]</script>',
});

const SERIE_A: FootballLeague = FOOTBALL_LEAGUES[0]!;

describe('collectors over a SourceIO', () => {
  it('builds the Brasileirão from its pages, asking each by name', async () => {
    const { io, asked } = memoryIO(leaguePages('serie-a'));

    const competition = await collectFootballLeague(SERIE_A, io, NOW);

    expect(competition).toMatchObject({
      slug: 'serie-a',
      sport: 'futebol',
      name: 'Brasileirão Série A',
      label: 'Brasileirão',
      cuts: [{ after: 16, label: 'Rebaixamento', below: true }],
    });
    expect(competition.teams.map((t) => t.code)).toEqual(['MIR', 'CAM']);
    expect(competition.matches).toHaveLength(1);
    expect(competition.matches[0]).toMatchObject({
      id: '346365',
      round: 35,
      channels: ['Premiere'],
      venue: 'Maião',
    });
    // Every round is asked offline; the missing ones are skipped.
    expect(asked.filter((f) => f.startsWith('serie-a-rodada-'))).toHaveLength(
      38,
    );
    expect(asked).toContain('serie-a-jogo-346365.html');
  });

  it('collects any league of the list the same way', async () => {
    const serieB: FootballLeague = {
      slug: 'serie-b',
      name: 'Brasileirão Série B',
      label: 'Série B',
      pageUrl: 'https://ge.globo.com/futebol/brasileirao-serie-b/',
      cuts: [{ after: 4, label: 'Acesso' }],
    };
    const { io, asked } = memoryIO(leaguePages('serie-b'));

    const competition = await collectFootballLeague(serieB, io, NOW);

    expect(competition).toMatchObject({ slug: 'serie-b', label: 'Série B' });
    expect(competition.matches[0]?.competition).toBe('serie-b');
    expect(asked.every((f) => f.startsWith('serie-b-'))).toBe(true);
  });

  it('keeps the rounds that are over between weekly full passes', async () => {
    const DAY = 24 * 60 * 60 * 1000;
    const first = await collectFootballLeague(
      SERIE_A,
      memoryIO(leaguePages('serie-a')).io,
      NOW,
    );
    const game = first.matches[0]!;
    const previous: CompetitionData = {
      ...first,
      fullRefreshAt: new Date(NOW - 2 * DAY).toISOString(),
      matches: [
        {
          ...game,
          id: 'over',
          round: 34,
          status: 'finished',
          startsAt: '2026-11-08T16:00:00-03:00',
          homeScore: 1,
          awayScore: 0,
        },
        game,
      ],
    };
    // A network run (not offline), so the published file can be leaned on.
    const run = (fullRefreshAt: string) => {
      const { io, asked } = memoryIO(leaguePages('serie-a'));
      const collected = collectFootballLeague(
        SERIE_A,
        { ...io, offline: false },
        NOW,
        { ...previous, fullRefreshAt },
      );
      const rounds = () => asked.filter((f) => f.startsWith('serie-a-rodada-'));
      return { collected, rounds };
    };

    const daily = run(new Date(NOW - 2 * DAY).toISOString());
    const competition = await daily.collected;
    expect(daily.rounds()).toHaveLength(37);
    expect(daily.rounds()).not.toContain('serie-a-rodada-34.json');
    expect(competition.matches.map((m) => m.id)).toEqual(['over', '346365']);
    expect(competition.fullRefreshAt).toBe(previous.fullRefreshAt);

    // A week after the last full pass: every round again.
    const weekly = run(new Date(NOW - 7 * DAY).toISOString());
    expect((await weekly.collected).fullRefreshAt).toBe(
      new Date(NOW).toISOString(),
    );
    expect(weekly.rounds()).toHaveLength(38);
  });

  it('refuses a league whose ge phase is not round-robin', async () => {
    const cup = tablePage.replace('Pontos Corridos', 'Mata-mata');
    const { io } = memoryIO(leaguePages('serie-a', cup));

    await expect(collectFootballLeague(SERIE_A, io, NOW)).rejects.toThrow(
      /not round-robin/,
    );
  });
});

describe('fixturesIO', () => {
  const dir = mkdtempSync(join(tmpdir(), 'onde-passa-io-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('reads saved pages and answers null for the optional missing ones', async () => {
    writeFileSync(join(dir, 'page.html'), '<p>ok</p>');
    const io = fixturesIO(dir);
    expect(io.offline).toBe(true);
    await expect(io.get('https://x', 'page.html')).resolves.toBe('<p>ok</p>');
    await expect(io.find('https://x', 'none.json')).resolves.toBeNull();
    await expect(io.post('https://x', {}, 'none.json')).resolves.toBeNull();
    await expect(io.get('https://x', 'none.html')).rejects.toThrow();
  });
});
