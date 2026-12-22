import type { CompetitionData, Match } from '../src/shared/api/snapshot';
import {
  isSettled,
  matchesByRound,
  needsFullRefresh,
  refreshMark,
} from './refresh';

// 2026-11-16 12:00 in Brasília (15:00 UTC).
const NOW = Date.parse('2026-11-16T12:00:00-03:00');
const league = (fullRefreshAt?: string) =>
  ({ fullRefreshAt }) as CompetitionData;
const game = (startsAt: string, status: Match['status'], round = 1) =>
  ({ startsAt, status, round }) as Match;

describe('needsFullRefresh', () => {
  it('asks every round about once a week, whatever the hour of the run', () => {
    // Six days ago at 06:00: the next day's 06:00 run does it.
    expect(needsFullRefresh(league('2026-11-10T09:00:00.000Z'), NOW)).toBe(
      false,
    );
    // The last pass ran late (the backup cron, 17:10 a week ago): the
    // morning run of the seventh day still does it.
    const late = Date.parse('2026-11-09T20:10:00.000Z');
    const seventhMorning = Date.parse('2026-11-16T09:00:00.000Z');
    expect(
      needsFullRefresh(league(new Date(late).toISOString()), seventhMorning),
    ).toBe(true);
  });

  it('does a full pass without previous data or the field', () => {
    expect(needsFullRefresh(undefined, NOW)).toBe(true);
    expect(needsFullRefresh(league(undefined), NOW)).toBe(true);
    expect(needsFullRefresh(league('garbage'), NOW)).toBe(true);
  });
});

describe('isSettled', () => {
  it('is over when every game finished over 36 h ago', () => {
    expect(
      isSettled([game('2026-11-14T16:00:00-03:00', 'finished')], NOW),
    ).toBe(true);
    // Yesterday: ge may still correct it.
    expect(
      isSettled([game('2026-11-15T16:00:00-03:00', 'finished')], NOW),
    ).toBe(false);
    // A postponed game keeps its round open.
    expect(
      isSettled(
        [
          game('2026-11-08T16:00:00-03:00', 'finished'),
          game('2026-11-09T16:00:00-03:00', 'postponed'),
        ],
        NOW,
      ),
    ).toBe(false);
    expect(isSettled([], NOW)).toBe(false);
  });
});

describe('refreshMark', () => {
  it('stamps a full pass and carries the last one otherwise', () => {
    expect(refreshMark(true, undefined, NOW)).toEqual({
      fullRefreshAt: '2026-11-16T15:00:00.000Z',
    });
    expect(refreshMark(false, league('2026-11-12T09:00:00.000Z'), NOW)).toEqual(
      { fullRefreshAt: '2026-11-12T09:00:00.000Z' },
    );
    expect(refreshMark(false, undefined, NOW)).toEqual({});
  });
});

describe('matchesByRound', () => {
  it('groups the published games by round', () => {
    const a = game('2026-11-08T16:00:00-03:00', 'finished', 1);
    const b = game('2026-11-09T16:00:00-03:00', 'finished', 1);
    const c = game('2026-11-15T16:00:00-03:00', 'finished', 2);
    const rounds = matchesByRound({ matches: [a, b, c] } as CompetitionData);

    expect(rounds.get(1)).toEqual([a, b]);
    expect(rounds.get(2)).toEqual([c]);
    expect(matchesByRound(undefined).size).toBe(0);
  });
});
