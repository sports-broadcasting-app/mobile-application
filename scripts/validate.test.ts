import { assertValidCompetition } from './validate';
import { buildF1Series, footballCompetition } from '../src/test/fixtures';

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
