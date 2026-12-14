import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { tapFeedback } from '@/shared/lib/haptics';

/**
 * How long a channel button says "Abrindo…" when the other app never takes
 * over (no app, no browser): then it goes back to "Assistir no X".
 */
export const OPENING_MS = 2500;

/**
 * The channel being opened, for the "Abrindo o Globoplay…" feedback. It
 * clears when the viewer comes back to the app, or after `OPENING_MS`.
 */
export function useOpening() {
  const [opening, setOpening] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setOpening(null);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') clear();
    });
    return () => {
      subscription.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [clear]);

  const start = useCallback((channel: string) => {
    tapFeedback();
    if (timer.current) clearTimeout(timer.current);
    setOpening(channel);
    timer.current = setTimeout(() => {
      timer.current = null;
      setOpening(null);
    }, OPENING_MS);
  }, []);

  return { opening, start };
}
