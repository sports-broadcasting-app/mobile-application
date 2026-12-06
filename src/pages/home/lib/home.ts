import type { CompetitionFilter } from '@/entities/competition/model/CompetitionContext';
import type {
  CompetitionSlug,
  Match,
  RaceSession,
  Sport,
} from '@/shared/api/snapshot';
import {
  getCompetition,
  isCompetitionSlug,
} from '@/shared/config/competitions';
import { formatWeekend } from '@/entities/session/lib/sessions';

/** The rules of the Jogos screen, apart from what draws them. */

export interface HomeSection {
  key: string;
  title: string;
  favorite?: boolean;
  matches: Match[];
  sessions: RaceSession[];
}

const sportOf = (slug: CompetitionSlug) => getCompetition(slug).sport;

function plural(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

/** The competitions a filter shows. */
export function scopeOf(
  filter: CompetitionFilter,
  followed: CompetitionSlug[],
  followedIn: (sport: Sport) => CompetitionSlug[],
): CompetitionSlug[] {
  if (filter === 'todos') return followed;
  return isCompetitionSlug(filter) ? [filter] : followedIn(filter);
}

/**
 * The day's list. One competition: a single unnamed section (the title
 * names it). Otherwise one section per competition, and in "Todos" your
 * teams' games first, in a section of their own.
 */
export function buildSections({
  filter,
  scope,
  matches,
  sessions,
  isFavoriteMatch,
}: {
  filter: CompetitionFilter;
  scope: CompetitionSlug[];
  matches: Match[];
  sessions: RaceSession[];
  isFavoriteMatch: (match: Match) => boolean;
}): HomeSection[] {
  if (isCompetitionSlug(filter)) {
    return [{ key: 'all', title: '', matches, sessions }];
  }
  const mine = filter === 'todos' ? matches.filter(isFavoriteMatch) : [];
  const groups: HomeSection[] = scope
    .map((slug) => ({
      key: slug,
      title: getCompetition(slug).name,
      matches: matches.filter(
        (match) => match.competition === slug && !mine.includes(match),
      ),
      sessions: sessions.filter((session) => session.competition === slug),
    }))
    .filter((section) => section.matches.length + section.sessions.length > 0);
  return mine.length > 0
    ? [
        {
          key: 'mine',
          title: 'Seus times',
          favorite: true,
          matches: mine,
          sessions: [],
        },
        ...groups,
      ]
    : groups;
}

/** "· 3 jogos" after a section title; none for "Seus times". */
export function sectionDetail(section: HomeSection): string | undefined {
  if (section.favorite) return undefined;
  return section.sessions.length > 0
    ? plural(section.sessions.length, 'sessão', 'sessões')
    : plural(section.matches.length, 'jogo', 'jogos');
}

/** Only Formula 1 in view: sessions, not games. */
export const onlySessions = (scope: CompetitionSlug[]) =>
  scope.every((slug) => sportOf(slug) === 'automobilismo');

/** The next weekend of a series, for the news card. */
export function describeNext(sessions: RaceSession[]): string | undefined {
  const [first] = sessions;
  if (!first) return undefined;
  const weekend = sessions.filter((s) => s.grandPrixId === first.grandPrixId);
  const when = formatWeekend(weekend);
  return `O próximo é o ${first.grandPrix}, ${when.includes(' a ') ? 'de' : 'em'} ${when}.`;
}
