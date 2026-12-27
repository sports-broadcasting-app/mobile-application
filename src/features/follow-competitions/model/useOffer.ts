import { useMemo } from 'react';
import {
  useCompetition,
  type CompetitionOffer,
} from '@/entities/competition/model/CompetitionContext';
import { useFavorites } from '@/entities/team/model/FavoritesContext';
import {
  useCompetitionStarts,
  usePhasedCompetitions,
  useStandings,
  useTeamsOf,
} from '@/shared/api/queries';
import type { CompetitionSlug } from '@/shared/api/snapshot';
import { getCompetition } from '@/shared/config/competitions';
import {
  buildOfferChoices,
  REFERENCE_LEAGUE,
  startText,
  type OfferChoice,
} from '../lib/offer';

/** A competition that came in with the offer and is already followed. */
export interface FeaturedCompetition {
  slug: CompetitionSlug;
  name: string;
  /** "Começa ter, 02/02". */
  start: string;
}

export interface OfferData {
  /** The group's name ("Estaduais"). */
  name: string;
  /** "2027", when the file says. */
  season: string | null;
  /**
   * Followed competitions with phases (Libertadores, Copa do Brasil) not
   * begun yet: they joined by the sport, and the offer says so.
   */
  featured: FeaturedCompetition[];
  choices: OfferChoice[];
}

/**
 * Everything the offer screen shows, or null until it is read, so the
 * screen never opens half empty.
 */
export function useOffer(
  offer: CompetitionOffer | undefined,
  todayMs: number,
): OfferData | null {
  const { followed } = useCompetition();
  const { favorites } = useFavorites();
  const offered = useMemo(() => offer?.competitions ?? [], [offer]);
  const { data: phased } = usePhasedCompetitions();
  const others = useMemo(
    () =>
      (phased ?? []).filter(
        (slug) => followed.includes(slug) && !offered.includes(slug),
      ),
    [phased, followed, offered],
  );
  const { data: starts } = useCompetitionStarts(
    offer ? [...offered, ...others] : [],
    todayMs,
  );
  const { data: teamsOf } = useTeamsOf(offer ? offered : []);
  const { data: table } = useStandings(REFERENCE_LEAGUE);

  return useMemo(() => {
    if (!offer || !phased || !starts || !teamsOf || !table) return null;
    const [first] = offered;
    // Read in table order (divided tables restart `position`).
    const known = new Map(table.map((row, index) => [row.teamId, index]));
    const featured = others.flatMap((slug) => {
      const start = starts[slug];
      // Begun already: no longer news.
      if (!start || start.first < todayMs) return [];
      const text = startText(start, todayMs);
      return text
        ? [
            {
              slug,
              name: getCompetition(slug).name,
              start: text,
              first: start.first,
            },
          ]
        : [];
    });
    return {
      name: offer.name,
      season: first ? (getCompetition(first).season ?? null) : null,
      // The one that starts first on top.
      featured: featured
        .sort((a, b) => a.first - b.first)
        .map(({ first: _first, ...item }) => item),
      choices: buildOfferChoices({
        competitions: offered,
        teamsOf,
        known,
        favoriteIds: new Set(
          Object.values(favorites).filter((id): id is string => Boolean(id)),
        ),
        starts,
        todayMs,
      }),
    };
  }, [
    offer,
    phased,
    starts,
    teamsOf,
    table,
    offered,
    others,
    favorites,
    todayMs,
  ]);
}
