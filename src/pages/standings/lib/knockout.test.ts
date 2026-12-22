import {
  defaultPhase,
  isTold,
  splitSides,
  focusMatch,
  legName,
  sideScore,
  sortTies,
  tieMatches,
} from './knockout';
import { buildCupCompetition } from '@/test/fixtures';
import type { Match } from '@/shared/api/snapshot';

const cup = buildCupCompetition();
const byId = new Map(cup.matches.map((match) => [match.id, match]));
const final = cup.phases![1]!;
const [tie, undecided] = final.ties!;

describe('knockout helpers', () => {
  it('counts each club goals across legs where home and away swap', () => {
    const played: Match[] = tieMatches(tie!, byId).map((match) =>
      match.id === '902'
        ? {
            ...match,
            status: 'finished',
            homeScore: 2,
            awayScore: 1,
            penalties: { home: 5, away: 4 },
          }
        : match,
    );
    // Flamengo: 1 at home, 1 away; Fluminense: 0 away, 2 at home.
    expect(sideScore(tie!.home, true, played)).toEqual({
      legs: [1, 1],
      total: 2,
      penalties: 4,
    });
    expect(sideScore(tie!.away, false, played)).toEqual({
      legs: [0, 2],
      total: 2,
      penalties: 5,
    });
  });

  it('has no goals before the first game, nor for a side not decided', () => {
    expect(sideScore(undecided!.home, true, [])).toEqual({
      legs: [],
      total: null,
      penalties: null,
    });
  });

  it('points to the live game, else the next, else the last', () => {
    const [first, second] = tieMatches(tie!, byId);
    expect(focusMatch([first!, second!])?.id).toBe('902');
    expect(focusMatch([first!, { ...second!, status: 'live' }])?.id).toBe(
      '902',
    );
    expect(focusMatch([first!])?.id).toBe('901');
    expect(focusMatch([])).toBeUndefined();
  });

  it('puts the ties of the user team first', () => {
    const sorted = sortTies(final.ties!, (id) => id === '999');
    expect(sorted.map((t) => t.id)).toEqual(['f1', 'f2']);
    const fluminense = sortTies([undecided!, tie!], (id) => id === '266');
    expect(fluminense.map((t) => t.id)).toEqual(['f1', 'f2']);
  });

  it('opens on the current phase, else the first', () => {
    expect(defaultPhase(cup.phases!)?.slug).toBe('final');
    expect(
      defaultPhase(cup.phases!.map((phase) => ({ ...phase, current: false })))
        ?.slug,
    ).toBe('taca-guanabara');
    expect(defaultPhase([])).toBeUndefined();
  });

  it('names the legs', () => {
    expect(legName(0, 1)).toBeNull();
    expect(legName(0, 2)).toBe('Ida');
    expect(legName(1, 2)).toBe('Volta');
    expect(legName(2, 3)).toBe('Jogo 3');
  });

  it('tells apart sides ge writes alike, and drops ties that say nothing', () => {
    const blank = { teamId: null, label: 'Venc. Semifinal TR1 ou 2' };
    expect(
      splitSides({ ...undecided!, home: blank, away: blank }),
    ).toMatchObject({
      home: { label: 'Venc. Semifinal TR1' },
      away: { label: 'Venc. Semifinal TR2' },
    });
    const draw = { teamId: null, label: 'Sorteio' };
    const drawn = { ...undecided!, home: draw, away: draw };
    expect(splitSides(drawn)).toBe(drawn);
    expect(isTold(drawn)).toBe(false);
    expect(isTold(tie!)).toBe(true);
  });
});
