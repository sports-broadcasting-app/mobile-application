// The live score Worker (pasted in the dashboard): plan in, live.json out.
import {
  brasiliaDate,
  findNflScore,
  LIVE_AGENDA_QUERY,
  NFL_EVERY_MINUTES,
  parseAgenda,
  parseBigBalls,
  run,
} from './worker.js';
import { LIVE_AGENDA_QUERY as COLLECTOR_QUERY } from '../../../scripts/football/geAgenda';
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

const agendaGame = (id: number, home: string, score: [unknown, unknown]) => ({
  match: {
    id,
    scoreboard: { home: score[0], away: score[1] },
    firstContestant: { popularName: home },
    secondContestant: { popularName: 'Outro' },
  },
});
// The shape geql answered on 2026-12-20 (Al-Nassr 0 x 0 on, Brighton 4 x 0
// over, Celta x Atlético on but not followed by ge).
const agenda = JSON.stringify({
  data: {
    agenda: {
      now: [
        agendaGame(101, 'Flamengo', [2, 1]),
        agendaGame(7, 'Celta', [null, null]),
      ],
      past: [agendaGame(354586, 'Brighton', [4, 0])],
    },
  },
});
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
      'https://geql.globo.com/graphql': agenda,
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

  it('reads the scored games of the ge agenda', () => {
    const scores = parseAgenda(agenda);
    expect(scores.get('101')).toEqual({
      status: 'live',
      home: 'Flamengo',
      homeScore: 2,
      awayScore: 1,
    });
    expect(scores.get('354586')?.status).toBe('finished');
    // ge does not follow it live: no score, no entry.
    expect(scores.has('7')).toBe(false);
    expect(parseAgenda('{"errors":[{}],"data":null}').size).toBe(0);
  });

  it('asks the agenda the same query as the collector', () => {
    expect(LIVE_AGENDA_QUERY).toBe(COLLECTOR_QUERY);
    expect(brasiliaDate('2026-12-14T01:30:00Z')).toBe('2026-12-13');
    expect(brasiliaDate('2026-12-13T22:00:00-03:00')).toBe('2026-12-13');
  });

  it('skips a game whose id points at other teams', async () => {
    const { DATA, written } = bucket({
      'live-plan.json': plan([{ ...football, id: '354586' }]),
    });
    const line = await run(
      { DATA },
      NOW,
      fetcher({ 'https://geql.globo.com/graphql': agenda }).fn,
    );
    expect(line).toContain('ge 2026-12-13 ok (0 of 1)');
    expect(JSON.parse(written['live.json']!).scores).toEqual([]);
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
