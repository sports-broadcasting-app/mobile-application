import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** How Jogos lists the day: a card per game, or the day by time. */
export type HomeView = 'cards' | 'agenda';

export const HOME_VIEW_KEY = '@home_view';

const isHomeView = (value: unknown): value is HomeView =>
  value === 'cards' || value === 'agenda';

/** The chosen view, kept on the device; cards until the person changes it. */
export function useHomeView(): [HomeView, (view: HomeView) => void] {
  const [view, setView] = useState<HomeView>('cards');

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(HOME_VIEW_KEY)
      .then((stored) => {
        if (!cancelled && isHomeView(stored)) setView(stored);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const choose = useCallback((next: HomeView) => {
    setView(next);
    AsyncStorage.setItem(HOME_VIEW_KEY, next).catch(() => {});
  }, []);

  return [view, choose];
}
