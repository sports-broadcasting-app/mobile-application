import {
  buildLivePlan,
  previousFootballDataIds,
  previousTables,
} from './plan.ts';
import type { CompetitionData, Match } from '../../src/shared/api/snapshot';

const NOW = Date.parse('2026-12-13T12:00:00Z');
const TABLE = 'https://api.globoesporte.globo.com/tabela/x/fase/y';

const match = (
  id: string,
  startsAt: string,
  status: Match['status'],
): Match => ({
  id,
  competition: 'serie-a',
  startsAt,
  round: 38,
  roundLabel: '38ª rodada',
  homeTeamId: '1',
  awayTeamId: '2',
  status,
  homeScore: null,
  awayScore: null,
  setScores: [],
  channels: [],
  venue: null,
  city: null,
});

const league = (
  slug: string,
  sport: CompetitionData['sport'],
  matches: Match[],
) =>
  ({
    slug,
    sport,
    name: slug,
    updatedAt: '',
    teams: [
      { id: '1', name: 'Flamengo', code: 'FLA', badgeUrl: null },
      { id: '2', name: 'Palmeiras', code: 'PAL', badgeUrl: null },
    ],
    matches,
    standings: [],
  }) as unknown as CompetitionData;

describe('buildLivePlan', () => {
  it('lists the next hours of football leagues with a ge table and the NFL', () => {
    const plan = buildLivePlan(
      [
        league('serie-a', 'futebol', [
          match('soon', '2026-12-13T19:00:00Z', 'scheduled'),
          match('on', '2026-12-13T11:00:00Z', 'live'),
          match('done', '2026-12-13T09:00:00Z', 'finished'),
          match('far', '2026-12-20T19:00:00Z', 'scheduled'),
        ]),
        league('nfl', 'futebol-americano', [
          match('n1', '2026-12-13T18:00:00Z', 'scheduled'),
        ]),
        league('masculina', 'volei', [
          match('v1', '2026-12-13T21:00:00Z', 'scheduled'),
        ]),
        league('la-liga', 'futebol', [
          match('l1', '2026-12-13T20:00:00Z', 'scheduled'),
        ]),
      ],
      { 'serie-a': TABLE },
      NOW,
    );
    expect(plan.games.map((g) => g.id)).toEqual(['soon', 'on', 'n1']);
    expect(plan.games[0]).toMatchObject({
      sport: 'futebol',
      round: 38,
      home: { name: 'Flamengo', code: 'FLA' },
    });
    expect(plan.geTables).toEqual({ 'serie-a': TABLE });
  });

  it('keeps only ge table URLs from the published plan', () => {
    expect(
      previousTables(
        JSON.stringify({ geTables: { a: TABLE, b: 'https://evil.example/' } }),
      ),
    ).toEqual({ a: TABLE });
    expect(previousTables('not json')).toEqual({});
    expect(previousTables(null)).toEqual({});
  });

  it('carries the football-data.org id of linked games', () => {
    const plan = buildLivePlan(
      [
        league('serie-a', 'futebol', [
          match('soon', '2026-12-13T19:00:00Z', 'scheduled'),
          match('other', '2026-12-13T20:00:00Z', 'scheduled'),
        ]),
      ],
      { 'serie-a': TABLE },
      NOW,
      new Map([['serie-a:soon', 501]]),
    );
    expect(plan.games[0]?.footballDataId).toBe(501);
    expect(plan.games[1]).not.toHaveProperty('footballDataId');
  });

  it('reads the football-data.org ids of the published plan', () => {
    expect(
      previousFootballDataIds(
        JSON.stringify({
          games: [
            { competition: 'serie-a', id: '9', footballDataId: 501 },
            { competition: 'serie-a', id: '10' },
          ],
        }),
      ),
    ).toEqual(new Map([['serie-a:9', 501]]));
    expect(previousFootballDataIds('not json').size).toBe(0);
    expect(previousFootballDataIds(null).size).toBe(0);
  });
});
