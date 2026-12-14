import { useEffect, useRef, useState } from 'react';

/** A score that went up while it was on screen: by how much on each side. */
export interface ScoreChange {
  /** Grows with each change: the key that restarts the celebration. */
  key: number;
  home: number;
  away: number;
}

/**
 * The last time the score went up while shown: a goal, a set, points. The
 * first score seen (a card coming in, a new day) is no change, nor is a
 * score going down (a source correcting itself).
 */
export function useScoreChange(
  homeScore: number | null,
  awayScore: number | null,
): ScoreChange | null {
  const previous = useRef({ home: homeScore, away: awayScore });
  const [change, setChange] = useState<ScoreChange | null>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = { home: homeScore, away: awayScore };
    if (
      before.home === null ||
      before.away === null ||
      homeScore === null ||
      awayScore === null
    ) {
      return;
    }
    const home = Math.max(0, homeScore - before.home);
    const away = Math.max(0, awayScore - before.away);
    if (home === 0 && away === 0) return;
    setChange((last) => ({ key: (last?.key ?? 0) + 1, home, away }));
  }, [homeScore, awayScore]);

  return change;
}
