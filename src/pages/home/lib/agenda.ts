import type { Match, RaceSession, Sport } from '@/shared/api/snapshot';
import { getCompetition } from '@/shared/config/competitions';
import { formatTime } from '@/shared/lib/date';
import type { HomeSection } from './home';

/** The Agenda view: the same day as the cards, by time instead of by competition. */

export type AgendaItem =
  | { key: string; startsAt: number; sport: Sport; match: Match; session: null }
  | {
      key: string;
      startsAt: number;
      sport: Sport;
      match: null;
      session: RaceSession;
    };

export interface AgendaGroup {
  time: string;
  items: AgendaItem[];
  /** A game of this time is on: the time is drawn in the live color. */
  live: boolean;
}

export interface Agenda {
  /** Today's finished games and sessions, folded in one line on top. */
  finished: AgendaItem[];
  groups: AgendaGroup[];
  /**
   * How many groups go above the "AGORA" line (they already started);
   * null when the day is not today.
   */
  nowAt: number | null;
}

const statusOf = (item: AgendaItem) => (item.match ?? item.session).status;

/**
 * Every game and session of the day's sections, once each (a favorite's
 * game sits in "Seus times" only), in start order and grouped by time.
 * Today, the finished ones fold into one line and a line marks now.
 */
export function buildAgenda(
  sections: HomeSection[],
  now: number,
  isToday: boolean,
): Agenda {
  const seen = new Set<string>();
  const items: AgendaItem[] = [];
  for (const section of sections) {
    for (const match of section.matches) {
      const key = `m-${match.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        key,
        startsAt: Date.parse(match.startsAt),
        sport: getCompetition(match.competition).sport,
        match,
        session: null,
      });
    }
    for (const session of section.sessions) {
      const key = `s-${session.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        key,
        startsAt: Date.parse(session.startsAt),
        sport: getCompetition(session.competition).sport,
        match: null,
        session,
      });
    }
  }
  items.sort((a, b) => a.startsAt - b.startsAt);

  const finished = isToday
    ? items.filter((item) => statusOf(item) === 'finished')
    : [];
  const groups: AgendaGroup[] = [];
  for (const item of items) {
    if (finished.includes(item)) continue;
    const time = formatTime((item.match ?? item.session).startsAt);
    const live = statusOf(item) === 'live';
    const last = groups[groups.length - 1];
    if (last && last.time === time) {
      last.items.push(item);
      last.live ||= live;
    } else {
      groups.push({ time, items: [item], live });
    }
  }

  const nowAt = isToday
    ? groups.filter(({ items: [first] }) => first && first.startsAt <= now)
        .length
    : null;
  return { finished, groups, nowAt };
}
