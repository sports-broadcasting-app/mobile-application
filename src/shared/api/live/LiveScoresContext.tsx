import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { getMatchesBetween } from '../database';
import type { Match } from '../snapshot';
import { isGameOn } from '../sync/syncService';
import { useSync } from '../sync/SyncContext';
import { getCompetition } from '@/shared/config/competitions';
import { fetchLiveScores } from './liveService';
import { liveKey, type LiveScores } from './liveScores';

/** How often an open app asks for the live scores while a game is on. */
export const LIVE_POLL_MS = 30_000;
const HOUR_MS = 60 * 60 * 1000;

/**
 * The sports the live Worker follows (football from ge, the NFL from Big
 * Balls); the others wait for the collector's file as before.
 */
const LIVE_SPORTS = new Set(['futebol', 'futebol-americano']);

/** Whether a saved game is one the live file can have a score for, now. */
export function followsLive(match: Match, now: number): boolean {
  return (
    LIVE_SPORTS.has(getCompetition(match.competition).sport) &&
    isGameOn(match, now)
  );
}

const LiveScoresContext = createContext<LiveScores>(new Map());

/**
 * Keeps the live scores while the app is open and a followed-by-the-Worker
 * game is on: `live.json` every `LIVE_POLL_MS` (a 304 when nothing changed),
 * and at once when the app comes back. With no game on it asks nothing.
 * The screens get the scores through the match queries (`withLiveScores`).
 */
export function LiveScoresProvider({ children }: { children: ReactNode }) {
  const [scores, setScores] = useState<LiveScores>(() => new Map());
  const etag = useRef<string | null>(null);
  const { dataVersion } = useSync();

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      // Only on screen: nothing in the background or while switching apps.
      const state = AppState.currentState;
      if (state === 'background' || state === 'inactive') return;
      const now = Date.now();
      // A game that started late last night may still be on.
      const recent = await getMatchesBetween(now - 12 * HOUR_MS, now + HOUR_MS);
      if (!recent.some((match) => followsLive(match, now))) return;
      const result = await fetchLiveScores(etag.current);
      if (!alive || result.kind === 'unchanged') return;
      etag.current = result.etag;
      setScores(
        new Map(
          result.file.scores.map((score) => [
            liveKey(score.competition, score.id),
            score,
          ]),
        ),
      );
    };
    const safeTick = () => {
      tick().catch(() => {});
    };
    safeTick();
    const timer = setInterval(safeTick, LIVE_POLL_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') safeTick();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, [dataVersion]);

  return (
    <LiveScoresContext.Provider value={scores}>
      {children}
    </LiveScoresContext.Provider>
  );
}

/** The live scores by `liveKey` (empty when no game is on). */
export function useLiveScores(): LiveScores {
  return useContext(LiveScoresContext);
}
