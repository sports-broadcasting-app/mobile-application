import { useEffect } from 'react';
import { useCompetition } from '@/entities/competition/model/CompetitionContext';
import { useFavorites } from '@/entities/team/model/FavoritesContext';
import {
  getMatchesBetween,
  getSessionsBetween,
  getTeams,
} from '@/shared/api/database';
import { useSync } from '@/shared/api/sync/SyncContext';
import { writeWidgets } from '../api/widgetBridge';
import { buildWidgetPayload, widgetWindow } from '../lib/widgetPayload';

/**
 * Writes the home-screen widgets' payload whenever what they show changes:
 * the saved data (`dataVersion`), the followed competitions or a favorite.
 * Failures are only logged: the widgets keep the last payload.
 */
export function useWidgetSync(): void {
  const { dataVersion } = useSync();
  const { followed } = useCompetition();
  const { favorites } = useFavorites();

  useEffect(() => {
    if (!dataVersion) return;
    let cancelled = false;
    const now = Date.now();
    const { from, to } = widgetWindow(now);
    Promise.all([
      getMatchesBetween(from, to),
      getSessionsBetween(from, to),
      getTeams(),
    ])
      .then(async ([matches, sessions, teams]) => {
        if (cancelled) return;
        await writeWidgets(
          buildWidgetPayload({
            matches,
            sessions,
            teamsById: new Map(teams.map((team) => [team.id, team])),
            followed,
            favorites,
            now,
          }),
        );
      })
      .catch((error: unknown) => {
        console.warn('Failed to update the widgets:', error);
      });
    return () => {
      cancelled = true;
    };
  }, [dataVersion, followed, favorites]);
}
