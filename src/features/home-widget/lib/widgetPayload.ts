import type {
  CompetitionSlug,
  Match,
  MatchStatus,
  RaceSession,
  Sport,
  Team,
} from '@/shared/api/snapshot';
import { getCompetition } from '@/shared/config/competitions';
import { getTeamName } from '@/shared/lib/teamName';
import { getTeamColor } from '@/entities/team/lib/teamColor';
import { asList, isObject } from '@/shared/lib/json';

/**
 * What the home-screen widgets show, written by the app (App Group on iOS,
 * AsyncStorage on Android) whenever its data, the followed competitions or
 * the favorite teams change. The widgets never read SQLite nor the network:
 * they render this, picking at their own clock which items are still ahead
 * (`visibleItems`, mirrored in targets/widget/Payload.swift).
 */
export interface WidgetTeam {
  code: string;
  name: string;
  /** Circle color (the app's team palette); text over it is white. */
  color: string;
}

export interface WidgetItem {
  id: string;
  /** The app screen a tap opens: "/match/123" or "/grand-prix/gp-do-catar-2026". */
  path: string;
  sport: Sport;
  /** Short competition name: "Brasileirão", "F1". */
  competition: string;
  /** ISO instants. `endsAt` is the expected end, for "ao vivo" by the clock. */
  startsAt: string;
  endsAt: string;
  status: MatchStatus;
  /** "Mirassol × Athletico-PR" or "GP do Catar · Corrida". */
  title: string;
  home: WidgetTeam | null;
  away: WidgetTeam | null;
  /** "1 × 1" once there is a score, else null. */
  score: string | null;
  channels: string[];
  /** A game of a favorite team. */
  favorite: boolean;
}

export interface WidgetPayload {
  version: 1;
  updatedAt: string;
  items: WidgetItem[];
}

/** How long a game usually lasts, for "ao vivo" between data refreshes. */
const LENGTH_MS: Record<Sport, number> = {
  futebol: 2 * 60 * 60 * 1000,
  volei: 2.5 * 60 * 60 * 1000,
  basquete: 2.5 * 60 * 60 * 1000,
  'futebol-americano': 3.5 * 60 * 60 * 1000,
  automobilismo: 2 * 60 * 60 * 1000,
};
/** The widget payload covers today and the next two days. */
export const WIDGET_DAYS = 3;
const MAX_ITEMS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (ms: number) => {
  const day = new Date(ms);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
};

/** The time window the app reads for the payload: today and two more days. */
export function widgetWindow(now: number): { from: number; to: number } {
  const from = startOfDay(now);
  return { from, to: from + WIDGET_DAYS * DAY_MS };
}

function toTeam(team: Team | undefined): WidgetTeam | null {
  if (!team) return null;
  return {
    code: team.code,
    name: getTeamName(team.name),
    color: getTeamColor(team.id),
  };
}

const endOf = (startsAt: string, sport: Sport) =>
  new Date(Date.parse(startsAt) + LENGTH_MS[sport]).toISOString();

/**
 * The payload from the saved data: games and sessions of the followed
 * competitions in the window, by start time, a favorite's games flagged.
 * Postponed games are left out.
 */
export function buildWidgetPayload({
  matches,
  sessions,
  teamsById,
  followed,
  favorites,
  now,
}: {
  matches: Match[];
  sessions: RaceSession[];
  teamsById: Map<string, Team>;
  followed: CompetitionSlug[];
  /** Competition → favorite team id. */
  favorites: Partial<Record<CompetitionSlug, string>>;
  now: number;
}): WidgetPayload {
  const following = new Set(followed);
  const items: WidgetItem[] = [];

  for (const match of matches) {
    if (!following.has(match.competition) || match.status === 'postponed') {
      continue;
    }
    const info = getCompetition(match.competition);
    const home = toTeam(teamsById.get(match.homeTeamId));
    const away = toTeam(teamsById.get(match.awayTeamId));
    if (!home || !away) continue;
    const favorite = favorites[match.competition];
    items.push({
      id: match.id,
      path: `/match/${match.id}`,
      sport: info.sport,
      competition: info.label,
      startsAt: match.startsAt,
      endsAt: endOf(match.startsAt, info.sport),
      status: match.status,
      title: `${home.name} × ${away.name}`,
      home,
      away,
      score:
        match.homeScore === null || match.awayScore === null
          ? null
          : `${match.homeScore} × ${match.awayScore}`,
      channels: match.channels,
      favorite:
        favorite !== undefined &&
        (match.homeTeamId === favorite || match.awayTeamId === favorite),
    });
  }

  for (const session of sessions) {
    if (!following.has(session.competition)) continue;
    const info = getCompetition(session.competition);
    if (session.status === 'postponed') continue;
    items.push({
      id: session.id,
      path: `/grand-prix/${session.grandPrixId}`,
      sport: info.sport,
      competition: info.label,
      startsAt: session.startsAt,
      endsAt: endOf(session.startsAt, info.sport),
      status: session.status,
      title: `${session.grandPrix} · ${session.name}`,
      home: null,
      away: null,
      score: null,
      channels: session.channels,
      favorite: false,
    });
  }

  items.sort(
    (a, b) =>
      Date.parse(a.startsAt) - Date.parse(b.startsAt) ||
      a.title.localeCompare(b.title),
  );
  return {
    version: 1,
    updatedAt: new Date(now).toISOString(),
    items: items.slice(0, MAX_ITEMS),
  };
}

/** Live by the data, or by the clock between its start and expected end. */
export function isLive(item: WidgetItem, now: number): boolean {
  if (item.status === 'live') return true;
  if (item.status !== 'scheduled') return false;
  return now >= Date.parse(item.startsAt) && now < Date.parse(item.endsAt);
}

const isOver = (item: WidgetItem, now: number) =>
  item.status === 'finished' || now >= Date.parse(item.endsAt);

/**
 * What a widget shows at `now`: today's items not over yet (live first);
 * with none left today, the next day that has some, and its label.
 */
export function visibleItems(
  payload: WidgetPayload,
  now: number,
): { day: 'today' | 'tomorrow' | 'later'; items: WidgetItem[] } {
  const today = startOfDay(now);
  const ahead = payload.items.filter((item) => !isOver(item, now));
  const todays = ahead.filter(
    (item) => startOfDay(Date.parse(item.startsAt)) === today,
  );
  const live = (item: WidgetItem) => (isLive(item, now) ? 0 : 1);
  if (todays.length > 0) {
    return {
      day: 'today',
      items: [...todays].sort((a, b) => live(a) - live(b)),
    };
  }
  const [next] = ahead;
  if (!next) return { day: 'today', items: [] };
  const nextDay = startOfDay(Date.parse(next.startsAt));
  return {
    day: nextDay === today + DAY_MS ? 'tomorrow' : 'later',
    items: ahead.filter(
      (item) => startOfDay(Date.parse(item.startsAt)) === nextDay,
    ),
  };
}

/** The "Seu time" widget: a favorite's live game, else its next one. */
export function nextFavorite(
  payload: WidgetPayload,
  now: number,
): WidgetItem | null {
  const ahead = payload.items.filter(
    (item) => item.favorite && !isOver(item, now),
  );
  return ahead.find((item) => isLive(item, now)) ?? ahead[0] ?? null;
}

const isText = (value: unknown): value is string => typeof value === 'string';

const toWidgetTeam = (value: unknown): WidgetTeam | null =>
  isObject(value) &&
  isText(value.code) &&
  isText(value.name) &&
  isText(value.color)
    ? { code: value.code, name: value.name, color: value.color }
    : null;

/**
 * A payload read back from storage (written by another app version, maybe):
 * items that do not read are dropped, a payload that does not is null.
 */
export function toWidgetPayload(value: unknown): WidgetPayload | null {
  if (!isObject(value) || value.version !== 1 || !isText(value.updatedAt)) {
    return null;
  }
  const items: WidgetItem[] = [];
  for (const raw of asList(value.items)) {
    if (
      !isObject(raw) ||
      !isText(raw.id) ||
      !isText(raw.path) ||
      !isText(raw.sport) ||
      !isText(raw.competition) ||
      !isText(raw.startsAt) ||
      !isText(raw.endsAt) ||
      !isText(raw.status) ||
      !isText(raw.title)
    ) {
      continue;
    }
    const sport = SPORTS_IN_WIDGET.find((entry) => entry === raw.sport);
    const status = STATUSES.find((entry) => entry === raw.status);
    if (!sport || !status) continue;
    items.push({
      id: raw.id,
      path: raw.path,
      sport,
      competition: raw.competition,
      startsAt: raw.startsAt,
      endsAt: raw.endsAt,
      status,
      title: raw.title,
      home: toWidgetTeam(raw.home),
      away: toWidgetTeam(raw.away),
      score: isText(raw.score) ? raw.score : null,
      channels: asList(raw.channels).filter(isText),
      favorite: raw.favorite === true,
    });
  }
  return { version: 1, updatedAt: value.updatedAt, items };
}

const SPORTS_IN_WIDGET: Sport[] = [
  'futebol',
  'volei',
  'basquete',
  'futebol-americano',
  'automobilismo',
];
const STATUSES: MatchStatus[] = ['scheduled', 'live', 'finished', 'postponed'];
