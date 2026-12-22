import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CompetitionSlug, Sport } from '@/shared/api/snapshot';
import { parseJson } from '@/shared/lib/json';
import {
  competitionSlugs,
  getCompetition,
  isCompetitionSlug,
  DEFAULT_COMPETITION,
  useCompetitionList,
  type CompetitionInfo,
} from '@/shared/config/competitions';

/** The Home filter: everything, one sport, or one competition. */
export type CompetitionFilter = 'todos' | Sport | CompetitionSlug;

export const FOLLOWED_KEY = '@followed_competitions';
/** Competitions the user has already been offered (onboarding or a card). */
export const KNOWN_KEY = '@known_competitions';
/**
 * Competitions of an offer group ("Estaduais") the user has answered: picked
 * or not, in the card, the onboarding or the settings.
 */
export const ANSWERED_OFFERS_KEY = '@answered_offers';
/** What every install knew before the list was stored (up to 1.4). */
const KNOWN_BEFORE_1_5: CompetitionSlug[] = [
  'masculina',
  'feminina',
  'serie-a',
  'nfl',
  'nba',
];

interface CompetitionContextValue {
  /**
   * Every competition the app shows (built in, plus the published file's),
   * in display order: a new one added to the collector shows up here.
   */
  competitions: CompetitionInfo[];
  /** The competitions the user follows, in display order. Never empty. */
  followed: CompetitionSlug[];
  isFollowed: (competition: CompetitionSlug) => boolean;
  /** Ignores an empty list: at least one competition stays followed. */
  setFollowed: (competitions: CompetitionSlug[]) => void;
  /** Sports with at least one followed competition, in display order. */
  followedSports: Sport[];
  /** The followed competitions of one sport. */
  followedIn: (sport: Sport) => CompetitionSlug[];
  /** The Home filter. */
  filter: CompetitionFilter;
  setFilter: (filter: CompetitionFilter) => void;
  /** The competition the Standings show: the last one picked anywhere. */
  competition: CompetitionSlug;
  /** Picking in the Standings filters the Home by the same competition. */
  setCompetition: (competition: CompetitionSlug) => void;
  /**
   * Competitions new to this install, of a sport the user does not follow:
   * the Home offers each once. A new competition of a followed sport is
   * followed straight away instead.
   */
  news: CompetitionSlug[];
  /** Follows it (true) or not, and never offers it again. */
  answerNews: (competition: CompetitionSlug, follow: boolean) => void;
  /**
   * Groups of competitions never followed by themselves ("Estaduais"), with
   * the ones not answered yet: the Home asks once which to follow.
   */
  offers: CompetitionOffer[];
  /** Follows `picked` of the offered ones, and never offers them again. */
  answerOffer: (offered: CompetitionSlug[], picked: CompetitionSlug[]) => void;
  /** Everything in this version was offered (the onboarding did it). */
  markAllKnown: () => void;
}

export interface CompetitionOffer {
  /** "Estaduais". */
  name: string;
  /** Its competitions not answered yet, in display order. */
  competitions: CompetitionSlug[];
}

const CompetitionContext = createContext<CompetitionContextValue>({
  competitions: [],
  followed: competitionSlugs(),
  isFollowed: () => true,
  setFollowed: () => {},
  followedSports: [],
  followedIn: () => [],
  filter: 'todos',
  setFilter: () => {},
  competition: DEFAULT_COMPETITION,
  setCompetition: () => {},
  news: [],
  answerNews: () => {},
  offers: [],
  answerOffer: () => {},
  markAllKnown: () => {},
});

/** Keeps the catalog's order and drops slugs it does not have (yet). */
function normalize(list: unknown[]): CompetitionSlug[] {
  return competitionSlugs().filter((slug) => list.includes(slug));
}

/**
 * `stored` plus `added`, without repeats, in the catalog's order; slugs the
 * catalog does not have (yet) are kept at the end.
 */
function union(
  stored: CompetitionSlug[],
  added: CompetitionSlug[],
): CompetitionSlug[] {
  const all = [...new Set([...stored, ...added])];
  const shown = normalize(all);
  return [...shown, ...all.filter((slug) => !shown.includes(slug))];
}

const sportOf = (slug: CompetitionSlug) => getCompetition(slug).sport;
const isOffered = (slug: CompetitionSlug) =>
  Boolean(getCompetition(slug).offer);

function store(key: string, list: CompetitionSlug[]): void {
  AsyncStorage.setItem(key, JSON.stringify(list)).catch(() => {});
}

/**
 * A stored list as it is: slugs the catalog does not have yet (a league
 * from the file, before it is read back from SQLite) are kept, not dropped.
 */
function parseList(stored: string | null): CompetitionSlug[] | null {
  if (!stored) return null;
  try {
    const parsed = parseJson(stored);
    return Array.isArray(parsed)
      ? parsed.filter((slug): slug is string => typeof slug === 'string')
      : null;
  } catch {
    return null;
  }
}

/**
 * What a stored state becomes in this version: competitions the install has
 * never seen join the followed list when their sport is followed, and are
 * offered (news) when it is not. Those of an offer group do neither: the
 * offer card asks for them.
 */
export function resolveNewCompetitions(
  followed: CompetitionSlug[],
  known: CompetitionSlug[],
): {
  followed: CompetitionSlug[];
  known: CompetitionSlug[];
  news: CompetitionSlug[];
} {
  const sports = new Set(normalize(followed).map(sportOf));
  const unseen = competitionSlugs().filter(
    (slug) => !known.includes(slug) && !isOffered(slug),
  );
  const joined = unseen.filter((slug) => sports.has(sportOf(slug)));
  return {
    followed: union(followed, joined),
    known: union(known, joined),
    news: unseen.filter((slug) => !joined.includes(slug)),
  };
}

/**
 * The followed competitions and the chosen filter, shared by the tabs.
 * Filtering the Home by a competition opens the Standings on it and the
 * other way round. Nothing stored (installs from before this choice) means
 * everything.
 */
export function CompetitionProvider({ children }: { children: ReactNode }) {
  // Re-renders when a new file brings (or drops) a competition.
  const competitions = useCompetitionList();
  // As stored: null is "everything" (installs from before the choice). Kept
  // whole, so a competition not in the catalog yet is not lost.
  const [stored, setStored] = useState<CompetitionSlug[] | null>(null);
  const [known, setKnown] = useState<CompetitionSlug[] | null>(null);
  // Null until read: the offer card waits for it, so it never flashes.
  const [answered, setAnswered] = useState<CompetitionSlug[] | null>(null);
  const [filter, setFilterState] = useState<CompetitionFilter>('todos');
  const [competition, setCompetitionState] =
    useState<CompetitionSlug>(DEFAULT_COMPETITION);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(FOLLOWED_KEY),
      AsyncStorage.getItem(KNOWN_KEY),
      AsyncStorage.getItem(ANSWERED_OFFERS_KEY),
    ])
      .then(([storedFollowed, storedKnown, storedAnswered]) => {
        setAnswered(parseList(storedAnswered) ?? []);
        const list = parseList(storedFollowed);
        // Following everything (nothing stored) already covers new ones.
        if (list && list.length > 0) {
          setStored(list);
          setKnown(parseList(storedKnown) ?? KNOWN_BEFORE_1_5);
        }
      })
      .catch(() => {});
  }, []);

  // Once the stored choice is read, and whenever the catalog grows: a
  // competition never seen joins the followed list (its sport is followed)
  // or becomes news.
  useEffect(() => {
    if (!stored || !known) return;
    const resolved = resolveNewCompetitions(stored, known);
    if (resolved.followed.length !== stored.length) {
      setStored(resolved.followed);
      store(FOLLOWED_KEY, resolved.followed);
    }
    if (resolved.known.length !== known.length) {
      setKnown(resolved.known);
      store(KNOWN_KEY, resolved.known);
    }
  }, [stored, known, competitions]);

  // Offered competitions not answered yet are never followed, even when the
  // stored list has them (an older build followed them by their sport).
  const pending = useMemo(
    () =>
      competitions
        .filter((info) => info.offer && !answered?.includes(info.slug))
        .map((info) => info.slug),
    [competitions, answered],
  );

  const followed = useMemo(() => {
    const shown = competitions
      .map((info) => info.slug)
      .filter((slug) => !pending.includes(slug));
    if (!stored) return shown;
    const list = shown.filter((slug) => stored.includes(slug));
    // Never empty: a list of competitions all gone means everything.
    return list.length > 0 ? list : shown;
  }, [competitions, stored, pending]);

  const followedIn = useCallback(
    (sport: Sport) => followed.filter((slug) => sportOf(slug) === sport),
    [followed],
  );

  // A filter the user can no longer pick falls back. A sport down to one
  // competition becomes that competition, as its chip does.
  useEffect(() => {
    if (filter !== 'todos') {
      if (isCompetitionSlug(filter)) {
        if (!followed.includes(filter)) setFilterState('todos');
      } else {
        const [only, ...others] = followedIn(filter);
        if (!only) setFilterState('todos');
        else if (others.length === 0) setFilterState(only);
      }
    }
    if (!followed.includes(competition)) {
      setCompetitionState(followed[0] ?? DEFAULT_COMPETITION);
    }
  }, [followed, filter, competition, followedIn]);

  const answer = useCallback((slugs: CompetitionSlug[]) => {
    if (slugs.length === 0) return;
    setAnswered((current) => {
      if (current && slugs.every((slug) => current.includes(slug))) {
        return current;
      }
      const all = union(current ?? [], slugs);
      store(ANSWERED_OFFERS_KEY, all);
      return all;
    });
  }, []);

  const setFollowed = useCallback(
    (next: CompetitionSlug[]) => {
      const list = normalize(next);
      if (list.length === 0) return;
      // Following one in the settings answers its offer.
      answer(list.filter(isOffered));
      setStored(list);
      store(FOLLOWED_KEY, list);
      // What is followed has been seen. Following everything until now (nothing
      // known stored) was seeing every competition shown.
      setKnown((current) => {
        const all = union(current ?? competitionSlugs(), list);
        store(KNOWN_KEY, all);
        return all;
      });
    },
    [answer],
  );

  const isFollowed = useCallback(
    (slug: CompetitionSlug) => followed.includes(slug),
    [followed],
  );

  const setFilter = useCallback(
    (next: CompetitionFilter) => {
      setFilterState(next);
      if (next === 'todos') return;
      if (isCompetitionSlug(next)) setCompetitionState(next);
      else {
        const first = followed.find((slug) => sportOf(slug) === next);
        if (first) setCompetitionState(first);
      }
    },
    [followed],
  );

  const setCompetition = useCallback((next: CompetitionSlug) => {
    setCompetitionState(next);
    setFilterState(next);
  }, []);

  const news = useMemo(
    () =>
      known
        ? competitions
            .filter((info) => !info.offer)
            .map((info) => info.slug)
            .filter((slug) => !known.includes(slug) && !followed.includes(slug))
        : [],
    [competitions, known, followed],
  );

  const offers = useMemo(() => {
    if (!answered) return [];
    const groups = new Map<string, CompetitionSlug[]>();
    for (const slug of pending) {
      const name = getCompetition(slug).offer ?? '';
      groups.set(name, [...(groups.get(name) ?? []), slug]);
    }
    return [...groups].map(([name, list]) => ({ name, competitions: list }));
  }, [pending, answered]);

  const answerOffer = useCallback(
    (offered: CompetitionSlug[], picked: CompetitionSlug[]) => {
      answer(offered);
      // Written even when nothing is picked: following everything (nothing
      // stored) would otherwise take the offered ones in once answered.
      setFollowed([
        ...followed.filter((slug) => !offered.includes(slug)),
        ...picked,
      ]);
    },
    [answer, followed, setFollowed],
  );

  const answerNews = useCallback(
    (slug: CompetitionSlug, follow: boolean) => {
      const nextKnown = union(known ?? competitionSlugs(), [slug]);
      setKnown(nextKnown);
      store(KNOWN_KEY, nextKnown);
      if (follow) setFollowed([...followed, slug]);
    },
    [known, followed, setFollowed],
  );

  // The onboarding showed every competition, the offered ones unmarked.
  const markAllKnown = useCallback(() => {
    const all = union(known ?? [], competitionSlugs());
    setKnown(all);
    store(KNOWN_KEY, all);
    answer(competitionSlugs().filter(isOffered));
  }, [known, answer]);

  const followedSports = useMemo(
    () => [...new Set(followed.map(sportOf))],
    [followed],
  );

  const value = useMemo(
    () => ({
      competitions,
      followed,
      isFollowed,
      setFollowed,
      followedSports,
      followedIn,
      filter,
      setFilter,
      competition,
      setCompetition,
      news,
      answerNews,
      offers,
      answerOffer,
      markAllKnown,
    }),
    [
      competitions,
      followed,
      isFollowed,
      setFollowed,
      followedSports,
      followedIn,
      filter,
      setFilter,
      competition,
      setCompetition,
      news,
      answerNews,
      offers,
      answerOffer,
      markAllKnown,
    ],
  );

  return (
    <CompetitionContext.Provider value={value}>
      {children}
    </CompetitionContext.Provider>
  );
}

export function useCompetition(): CompetitionContextValue {
  return useContext(CompetitionContext);
}
