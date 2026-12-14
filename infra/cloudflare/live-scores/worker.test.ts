// The live score Worker (pasted in the dashboard): plan in, live.json out.
import {
  findNflScore,
  NFL_EVERY_MINUTES,
  parseBigBalls,
  parseGeRound,
  run,
} from './worker.js';
import type {
  LiveFile,
  LivePlan,
  PlannedGame,
} from '../../../src/shared/api/snapshot';

const TABLE =
  'https://api.globoesporte.globo.com/tabela/abc/fase/brasileiro-2026';
// A minute divisible by NFL_EVERY_MINUTES: Big Balls is asked.
const NOW = Date.parse('2026-12-13T19:00:00Z');

const football: PlannedGame = {
  competition: 'serie-a',
  sport: 'futebol',
  id: '101',
  startsAt: '2026-12-13T16:00:00-03:00',
  status: 'scheduled',
  round: 38,
  home: { name: 'Flamengo', code: 'FLA' },
  away: { name: 'Palmeiras', code: 'PAL' },
};
const nfl: PlannedGame = {
  competition: 'nfl',
  sport: 'futebol-americano',
  id: '9',
  startsAt: '2026-12-13T15:00:00-03:00',
  status: 'scheduled',
  round: 15,
  home: { name: 'Kansas City Chiefs', code: 'KC' },
  away: { name: 'Buffalo Bills', code: 'BUF' },
};

function bucket(files: Record<string, unknown>) {
  const written: Record<string, string> = {};
  return {
    written,
    DATA: {
      get: async (key: string) =>
        key in files ? { text: async () => JSON.stringify(files[key]) } : null,
      put: async (key: string, value: string) => {
        written[key] = value;
      },
    },
  };
}

const plan = (games: PlannedGame[]): LivePlan => ({
  version: 1,
  generatedAt: '2026-12-13T18:00:00Z',
  geTables: { 'serie-a': TABLE },
  games,
});

const geRound = JSON.stringify([
  {
    id: 101,
    jogo_ja_comecou: true,
    placar_oficial_mandante: 2,
    placar_oficial_visitante: 1,
    transmissao: { broadcast: { id: 'AO_VIVO' } },
  },
]);
const bigBalls = JSON.stringify({
  data: [
    {
      kickoff_utc: '2026-12-13T18:00:00Z',
      status: 'live',
      home: { name: 'Buffalo Bills' },
      away: { name: 'Kansas City Chiefs' },
      score: { home: 7, away: 14 },
    },
  ],
});

function fetcher(answers: Record<string, string>) {
  const asked: string[] = [];
  const fn = async (url: string) => {
    asked.push(url);
    const prefix = Object.keys(answers).find((k) => url.startsWith(k));
    return prefix
      ? new Response(answers[prefix])
      : new Response('no', { status: 500 });
  };
  return { asked, fn };
}

describe('live score Worker', () => {
  it('does nothing outside game hours', async () => {
    const { DATA, written } = bucket({ 'live-plan.json': plan([football]) });
    const { asked, fn } = fetcher({});
    const later = Date.parse('2026-12-14T08:00:00Z');
    expect(await run({ DATA }, later, fn)).toBe('no game on');
    expect(asked).toEqual([]);
    expect(written).toEqual({});
  });

  it('writes the score of the games on: ge each minute, NFL every 5', async () => {
    const { DATA, written } = bucket({
      'live-plan.json': plan([football, nfl]),
    });
    const { asked, fn } = fetcher({
      [`${TABLE}/rodada/38/jogos/`]: geRound,
      'https://api.bigballsdata.com/': bigBalls,
    });
    await run({ DATA, BIGBALLS_KEY: 'k' }, NOW, fn);
    expect(asked).toHaveLength(2);
    const file: LiveFile = JSON.parse(written['live.json']!);
    expect(file.scores).toEqual([
      expect.objectContaining({
        id: '101',
        status: 'live',
        homeScore: 2,
        awayScore: 1,
      }),
      // Oriented to ge's home (Chiefs).
      expect.objectContaining({
        id: '9',
        status: 'live',
        homeScore: 14,
        awayScore: 7,
      }),
    ]);
  });

  it('keeps the last NFL score between Big Balls minutes', async () => {
    const old = {
      competition: 'nfl',
      id: '9',
      status: 'live',
      homeScore: 3,
      awayScore: 0,
      at: '2026-12-13T19:00:00Z',
    };
    const { DATA, written } = bucket({
      'live-plan.json': plan([nfl]),
      'live.json': { version: 1, generatedAt: '', scores: [old] },
    });
    const { asked, fn } = fetcher({});
    await run({ DATA, BIGBALLS_KEY: 'k' }, NOW + 60_000, fn);
    expect(NFL_EVERY_MINUTES).toBe(5);
    expect(asked).toEqual([]);
    expect(JSON.parse(written['live.json']!).scores).toEqual([old]);
  });

  it('keeps the last scores when a source fails', async () => {
    const old = {
      competition: 'serie-a',
      id: '101',
      status: 'live',
      homeScore: 1,
      awayScore: 1,
      at: '2026-12-13T18:59:00Z',
    };
    const { DATA, written } = bucket({
      'live-plan.json': plan([football]),
      'live.json': { version: 1, generatedAt: '', scores: [old] },
    });
    const line = await run({ DATA }, NOW, fetcher({}).fn);
    expect(line).toContain('ge failed');
    expect(JSON.parse(written['live.json']!).scores).toEqual([old]);
  });

  it('reads ge status like the collector', () => {
    const starts = new Map([['1', '2026-12-13T16:00:00-03:00']]);
    const row = (extra: object) =>
      JSON.stringify([
        {
          id: 1,
          placar_oficial_mandante: 0,
          placar_oficial_visitante: 0,
          ...extra,
        },
      ]);
    expect(parseGeRound(row({}), starts, NOW).get('1')).toEqual({
      status: 'scheduled',
      homeScore: null,
      awayScore: null,
    });
    expect(
      parseGeRound(
        row({ transmissao: { broadcast: { id: 'ENCERRADA' } } }),
        starts,
        NOW,
      ).get('1')?.status,
    ).toBe('finished');
    // Started and past its expected length: over.
    expect(
      parseGeRound(
        row({ jogo_ja_comecou: true }),
        starts,
        NOW + 3 * 3600_000,
      ).get('1')?.status,
    ).toBe('finished');
  });

  it('skips Big Balls games without a score and other matchups', () => {
    const games = parseBigBalls(
      JSON.stringify({
        data: [
          {
            kickoff_utc: '2026-12-13T18:00:00Z',
            status: 'live',
            home: { name: 'A' },
            away: { name: 'B' },
            score: {},
          },
        ],
      }),
    );
    expect(games[0]?.status).toBe('scheduled');
    expect(findNflScore(nfl, games)).toBeNull();
    expect(parseBigBalls('{"error":"quota"}')).toEqual([]);
  });
});
