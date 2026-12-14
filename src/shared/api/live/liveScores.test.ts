import {
  liveKey,
  LIVE_SCORE_MAX_AGE_MS,
  withLiveScore,
  withLiveScores,
} from './liveScores';
import { toLiveFile } from '@/shared/lib/guards';
import type { LiveScore, Match } from '../snapshot';
import { scheduledMatch } from '@/test/fixtures';

const NOW = Date.parse('2026-12-13T19:00:00Z');
const game: Match = { ...scheduledMatch, competition: 'serie-a', id: '101' };

const score = (extra: Partial<LiveScore> = {}): LiveScore => ({
  competition: 'serie-a',
  id: '101',
  status: 'live',
  homeScore: 2,
  awayScore: 1,
  at: new Date(NOW - 60_000).toISOString(),
  ...extra,
});
const scores = (s: LiveScore) => new Map([[liveKey(s.competition, s.id), s]]);

describe('withLiveScore', () => {
  it('puts a fresh live score on the saved game', () => {
    expect(withLiveScore(game, scores(score()), NOW)).toMatchObject({
      status: 'live',
      homeScore: 2,
      awayScore: 1,
      channels: game.channels,
    });
  });

  it('leaves a stale score to the saved data', () => {
    const old = score({
      at: new Date(NOW - LIVE_SCORE_MAX_AGE_MS - 1).toISOString(),
    });
    expect(withLiveScore(game, scores(old), NOW)).toBe(game);
  });

  it('never reopens a game the saved data has finished', () => {
    const finished = {
      ...game,
      status: 'finished' as const,
      homeScore: 3,
      awayScore: 1,
    };
    expect(withLiveScore(finished, scores(score()), NOW)).toBe(finished);
  });

  it('ignores games not started and other games', () => {
    expect(
      withLiveScore(
        game,
        scores(
          score({ status: 'scheduled', homeScore: null, awayScore: null }),
        ),
        NOW,
      ),
    ).toBe(game);
    expect(withLiveScores([game], scores(score({ id: '999' })), NOW)).toEqual([
      game,
    ]);
    expect(withLiveScores([game], new Map(), NOW)).toEqual([game]);
  });
});

describe('toLiveFile', () => {
  it('keeps the good lines and drops the bad', () => {
    const file = toLiveFile({
      version: 1,
      generatedAt: 'x',
      scores: [score(), { id: 1 }, { ...score(), status: 'halftime' }],
    });
    expect(file?.scores).toEqual([score()]);
  });

  it('refuses anything else', () => {
    expect(toLiveFile({ version: 2, generatedAt: 'x', scores: [] })).toBeNull();
    expect(toLiveFile('nope')).toBeNull();
  });
});
