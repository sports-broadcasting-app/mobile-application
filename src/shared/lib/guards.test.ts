import { isSnapshot, toCompetitionRecord, toPhase } from './guards';
import {
  buildCupCompetition,
  buildSnapshot,
  scheduledMatch,
} from '@/test/fixtures';

describe('toPhase', () => {
  it('reads a knockout phase, dropping ties that do not read', () => {
    expect(
      toPhase({
        slug: 'final',
        name: 'Final',
        kind: 'knockout',
        current: true,
        legs: 2,
        ties: [
          {
            id: 'f1',
            name: 'Final',
            home: { teamId: '262', label: null },
            away: { label: '1º B' },
            matchIds: ['901', 7],
            winnerTeamId: null,
          },
          { name: 'no id' },
        ],
      }),
    ).toEqual({
      slug: 'final',
      name: 'Final',
      kind: 'knockout',
      current: true,
      legs: 2,
      ties: [
        {
          id: 'f1',
          name: 'Final',
          home: { teamId: '262', label: null },
          away: { teamId: null, label: '1º B' },
          matchIds: ['901'],
          winnerTeamId: null,
        },
      ],
    });
  });

  it('reads a table phase with its lines, and refuses an unknown kind', () => {
    expect(
      toPhase({
        slug: 'tg',
        name: 'Taça Guanabara',
        kind: 'table',
        cuts: [{ after: 4, label: 'Semifinal' }, { label: 'x' }],
      }),
    ).toEqual({
      slug: 'tg',
      name: 'Taça Guanabara',
      kind: 'table',
      current: false,
      cuts: [{ after: 4, label: 'Semifinal' }],
    });
    expect(toPhase({ slug: 'x', name: 'X', kind: 'groups' })).toBeNull();
    expect(toPhase('final')).toBeNull();
  });
});

describe('toCompetitionRecord', () => {
  it('keeps the phases and the offer group of a saved competition', () => {
    const { slug, sport, name, phases, offer } = buildCupCompetition();
    const record = toCompetitionRecord({ slug, sport, name, phases, offer });
    expect(record?.offer).toBe('Estaduais');
    expect(record?.phases?.map((phase) => phase.slug)).toEqual([
      'taca-guanabara',
      'final',
    ]);
  });

  it('leaves both out when the record has none', () => {
    const record = toCompetitionRecord({
      slug: 'serie-a',
      sport: 'futebol',
      name: 'Brasileirão',
      phases: 'none',
    });
    expect(record).not.toHaveProperty('phases');
    expect(record).not.toHaveProperty('offer');
  });
});

describe('isSnapshot', () => {
  const base = () => buildSnapshot([scheduledMatch]);

  it('takes competitions with phases published apart', () => {
    expect(isSnapshot({ ...base(), phased: [buildCupCompetition()] })).toBe(
      true,
    );
  });

  it('refuses a phased entry without phases or teams', () => {
    const { phases: _phases, ...noPhases } = buildCupCompetition();
    expect(isSnapshot({ ...base(), phased: [noPhases] })).toBe(false);
    expect(
      isSnapshot({
        ...base(),
        phased: [{ ...buildCupCompetition(), teams: [] }],
      }),
    ).toBe(false);
  });
});
