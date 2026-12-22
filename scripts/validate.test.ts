import type { CompetitionData } from '../src/shared/api/snapshot';
import { toPublished } from './fallback';
import { assertValidCompetition, assertValidSnapshot } from './validate';
import {
  buildCupCompetition,
  buildF1Series,
  footballCompetition,
} from '../src/test/fixtures';

describe('assertValidCompetition: what the app shows of a new competition', () => {
  const series = buildF1Series();

  it('takes a series with its standings tables', () => {
    expect(() =>
      assertValidCompetition({
        ...series,
        label: 'F1',
        rankings: [
          {
            id: 'pilotos',
            title: 'Pilotos',
            rows: [
              {
                position: 1,
                name: 'Lando Norris',
                team: 'McLaren',
                points: 408,
                wins: 7,
              },
              {
                position: 2,
                name: 'Oscar Piastri',
                team: 'McLaren',
                points: 392,
              },
            ],
          },
          {
            id: 'equipes',
            title: 'Equipes',
            rows: [{ position: 1, name: 'McLaren', team: null, points: 800 }],
          },
        ],
      }),
    ).not.toThrow();
  });

  it('refuses an empty short name', () => {
    expect(() => assertValidCompetition({ ...series, label: ' ' })).toThrow(
      'empty short name',
    );
  });

  it('refuses two tables with the same id, or a row without a name', () => {
    const table = { id: 'pilotos', title: 'Pilotos', rows: [] };
    expect(() =>
      assertValidCompetition({ ...series, rankings: [table, table] }),
    ).toThrow('bad ranking');
    expect(() =>
      assertValidCompetition({
        ...series,
        rankings: [
          {
            ...table,
            rows: [{ position: 1, name: '', team: null, points: 1 }],
          },
        ],
      }),
    ).toThrow('bad row');
  });

  it('refuses standings tables outside motorsport', () => {
    expect(() =>
      assertValidCompetition({
        ...footballCompetition,
        rankings: [{ id: 'x', title: 'X', rows: [] }],
      }),
    ).toThrow('rankings are for motorsport');
  });

  it('refuses a standings line past the last team', () => {
    expect(() =>
      assertValidCompetition({
        ...footballCompetition,
        cuts: [{ after: 16, label: 'Rebaixamento', below: true }],
      }),
    ).toThrow('standings line after 16 of 2 teams');
    expect(() =>
      assertValidCompetition({
        ...footballCompetition,
        cuts: [{ after: 0, label: 'Acesso' }],
      }),
    ).toThrow('bad standings line');
  });
});

describe('assertValidCompetition: competitions with phases', () => {
  it('takes a state championship with tables and ties', () => {
    expect(() => assertValidCompetition(buildCupCompetition())).not.toThrow();
  });

  it('refuses two phases with one slug', () => {
    const cup = buildCupCompetition();
    cup.phases = [
      cup.phases![0]!,
      { ...cup.phases![1]!, slug: 'taca-guanabara' },
    ];
    expect(() => assertValidCompetition(cup)).toThrow('bad phase');
  });

  it('refuses a row or a game outside the phases', () => {
    const rows = buildCupCompetition();
    rows.standings[0] = { ...rows.standings[0]!, phase: 'nope' };
    expect(() => assertValidCompetition(rows)).toThrow('outside the phases');
    const games = buildCupCompetition();
    games.matches[0] = { ...games.matches[0]!, phase: 'nope' };
    expect(() => assertValidCompetition(games)).toThrow('outside the phases');
  });

  it('refuses the same club twice in one table', () => {
    const cup = buildCupCompetition();
    cup.standings.push(cup.standings[0]!);
    expect(() => assertValidCompetition(cup)).toThrow('bad standings row');
  });

  it('refuses a tie with an unknown club or a game of another phase', () => {
    const unknown = buildCupCompetition();
    unknown.phases![1]!.ties![0]!.home.teamId = '999';
    expect(() => assertValidCompetition(unknown)).toThrow(
      'unknown team in tie',
    );
    const lost = buildCupCompetition();
    lost.phases![1]!.ties![0]!.matchIds = ['800'];
    expect(() => assertValidCompetition(lost)).toThrow('lost match 800');
  });
});

/** A round-robin league of the cup's clubs, valid on its own. */
function league(): CompetitionData {
  const { phases: _phases, offer: _offer, ...cup } = buildCupCompetition();
  const { phase: _phase, ...game } = cup.matches[0]!;
  return {
    ...cup,
    slug: 'serie-a',
    standings: cup.standings.map(({ phase: _p, group: _g, ...row }) => row),
    matches: cup.teams.map((team, index) => ({
      ...game,
      id: `l${index}`,
      homeTeamId: team.id,
      awayTeamId: cup.teams[(index + 1) % cup.teams.length]!.id,
    })),
  };
}

describe('assertValidSnapshot: where each competition is published', () => {
  const at = '2026-12-22T12:00:00.000Z';
  const plain = league();

  it('publishes competitions with phases in phased, apart from the others', () => {
    const snapshot = toPublished(at, [
      plain,
      buildCupCompetition(),
      buildF1Series(),
    ]);
    expect(snapshot.competitions.map((c) => c.slug)).toEqual([plain.slug]);
    expect(snapshot.phased?.map((c) => c.slug)).toEqual(['carioca']);
    expect(snapshot.series?.map((c) => c.slug)).toEqual(['f1']);
    expect(() => assertValidSnapshot(snapshot)).not.toThrow();
  });

  it('leaves phased out when no competition has phases', () => {
    expect(toPublished(at, [plain])).not.toHaveProperty('phased');
  });

  it('refuses a competition with phases among the competitions', () => {
    const snapshot = toPublished(at, [plain]);
    snapshot.competitions.push(buildCupCompetition());
    expect(() => assertValidSnapshot(snapshot)).toThrow(/belongs in phased/);
  });

  it('refuses an entry of phased without phases', () => {
    const snapshot = toPublished(at, [plain]);
    snapshot.phased = [plain];
    expect(() => assertValidSnapshot(snapshot)).toThrow(/needs phases/);
  });
});
