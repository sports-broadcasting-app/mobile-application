import {
  endedCompetitions,
  inSeason,
  seasonFilter,
  SEASON_GRACE_MS,
} from './season';

const NOW = Date.parse('2026-12-04T12:00:00-03:00');
const HOUR = 60 * 60 * 1000;

describe('season', () => {
  it('ends a competition with nothing left and its last game over the grace period ago', () => {
    const ended = endedCompetitions(
      [
        // The Brasileirão: 380 games played, the last one 3 days ago.
        {
          competition: 'serie-a',
          lastStartMs: NOW - 3 * 24 * HOUR,
          pending: 0,
        },
        // Final round yesterday: the final table stays a little longer.
        {
          competition: 'premier-league',
          lastStartMs: NOW - 24 * HOUR,
          pending: 0,
        },
        // Games left, even if the last saved one is old.
        {
          competition: 'masculina',
          lastStartMs: NOW - 30 * 24 * HOUR,
          pending: 2,
        },
      ],
      NOW,
    );
    expect([...ended]).toEqual(['serie-a']);
  });

  it('adds up the games and the sessions of a competition', () => {
    const ended = endedCompetitions(
      [
        {
          competition: 'f1',
          lastStartMs: NOW - SEASON_GRACE_MS - HOUR,
          pending: 0,
        },
        { competition: 'f1', lastStartMs: NOW - HOUR, pending: 0 },
      ],
      NOW,
    );
    expect(ended.size).toBe(0);
  });

  it('keeps the followed list when every competition is over', () => {
    const ended = new Set(['serie-a']);
    expect(inSeason(['serie-a', 'nfl'], ended)).toEqual(['nfl']);
    expect(inSeason(['serie-a'], ended)).toEqual(['serie-a']);
  });

  it('moves the Home filter off a competition out of season', () => {
    expect(seasonFilter('serie-a', ['masculina', 'nfl'])).toBe('todos');
    expect(seasonFilter('nfl', ['masculina', 'nfl'])).toBe('nfl');
    expect(seasonFilter('todos', ['nfl'])).toBe('todos');
    // Volleyball down to one competition: its chip is that competition.
    expect(seasonFilter('volei', ['masculina', 'nfl'])).toBe('masculina');
    expect(seasonFilter('futebol', ['nfl'])).toBe('todos');
    expect(seasonFilter('volei', ['masculina', 'feminina'])).toBe('volei');
  });
});
