import type {
  CompetitionPhase,
  KnockoutTie,
  LiveFile,
  LiveScore,
  Match,
  RaceSession,
  Ranking,
  RankingRow,
  StandingsCut,
  Snapshot,
  Standing,
  Team,
  TieSide,
  Transfer,
} from '../api/snapshot';
// With the extension: the collector runs this file in Node too.
import { asList, isObject } from './json.ts';

/**
 * Checks for data the app and the collector read back: the published file,
 * and rows the app saved itself. They look at what every reader relies on
 * (ids, dates, the lists), not every field, since the collector validates
 * the whole file before publishing (scripts/validate.ts).
 */

const isText = (value: unknown): value is string => typeof value === 'string';

/** The published file as every build since 1.0 reads it. */
export function isSnapshot(value: unknown): value is Snapshot {
  if (!isObject(value) || value.version !== 2) return false;
  const { competitions, series, phased } = value;
  const withTeams = (c: unknown): boolean =>
    isObject(c) && asList(c.teams).length > 0 && Array.isArray(c.matches);
  return (
    Array.isArray(competitions) &&
    competitions.every(withTeams) &&
    (series === undefined ||
      (Array.isArray(series) &&
        series.every((s) => isObject(s) && Array.isArray(s.sessions)))) &&
    (phased === undefined ||
      (Array.isArray(phased) &&
        phased.every(
          (c) => withTeams(c) && isObject(c) && Array.isArray(c.phases),
        )))
  );
}

export const isTeam = (value: unknown): value is Team =>
  isObject(value) && isText(value.id) && isText(value.name);

export const isMatch = (value: unknown): value is Match =>
  isObject(value) &&
  isText(value.id) &&
  isText(value.startsAt) &&
  isText(value.homeTeamId) &&
  isText(value.awayTeamId) &&
  Array.isArray(value.channels);

export const isRaceSession = (value: unknown): value is RaceSession =>
  isObject(value) &&
  isText(value.id) &&
  isText(value.grandPrixId) &&
  isText(value.startsAt) &&
  Array.isArray(value.channels);

export const isStanding = (value: unknown): value is Standing =>
  isObject(value) && isText(value.teamId) && typeof value.position === 'number';

export const isTransfer = (value: unknown): value is Transfer =>
  isObject(value) && isText(value.id) && isText(value.athleteName);

const isCut = (value: unknown): value is StandingsCut =>
  isObject(value) && typeof value.after === 'number' && isText(value.label);

const isRankingRow = (value: unknown): value is RankingRow =>
  isObject(value) &&
  typeof value.position === 'number' &&
  isText(value.name) &&
  typeof value.points === 'number';

/** A motorsport table; rows that do not read are dropped, not the table. */
export function toRanking(value: unknown): Ranking | null {
  if (!isObject(value) || !isText(value.id) || !isText(value.title)) {
    return null;
  }
  const rows = asList(value.rows).filter(isRankingRow);
  return {
    id: value.id,
    title: value.title,
    rows,
    ...(isText(value.updatedAt) ? { updatedAt: value.updatedAt } : {}),
  };
}

const toTieSide = (value: unknown): TieSide => ({
  teamId: isObject(value) && isText(value.teamId) ? value.teamId : null,
  label: isObject(value) && isText(value.label) ? value.label : null,
});

function toTie(value: unknown): KnockoutTie | null {
  if (!isObject(value) || !isText(value.id) || !isText(value.name)) return null;
  return {
    id: value.id,
    name: value.name,
    home: toTieSide(value.home),
    away: toTieSide(value.away),
    matchIds: asList(value.matchIds).filter(isText),
    winnerTeamId: isText(value.winnerTeamId) ? value.winnerTeamId : null,
  };
}

/** A stage of a cup or state championship; bad ties are dropped. */
export function toPhase(value: unknown): CompetitionPhase | null {
  if (
    !isObject(value) ||
    !isText(value.slug) ||
    !isText(value.name) ||
    (value.kind !== 'table' && value.kind !== 'knockout')
  ) {
    return null;
  }
  const ties = asList(value.ties)
    .map(toTie)
    .filter((tie): tie is KnockoutTie => tie !== null);
  return {
    slug: value.slug,
    name: value.name,
    kind: value.kind,
    current: value.current === true,
    ...(Array.isArray(value.cuts) ? { cuts: value.cuts.filter(isCut) } : {}),
    ...(typeof value.legs === 'number' ? { legs: value.legs } : {}),
    ...(value.kind === 'knockout' ? { ties } : {}),
  };
}

/** What the app keeps of a competition besides its games: see database.ts. */
export interface CompetitionRecord {
  slug: string;
  /** Text: a sport this build does not know is filtered out later. */
  sport: string;
  name: string;
  label?: string | undefined;
  cuts?: StandingsCut[] | undefined;
  rankings?: Ranking[] | undefined;
  /** "2027", "2026/27": saved from 2.1 on, missing in older rows. */
  season?: string | undefined;
  /** Stages of a cup or state championship (2.1 OTA on). */
  phases?: CompetitionPhase[] | undefined;
  /** The group it is offered in ("Estaduais"): never followed by itself. */
  offer?: string | undefined;
}

/** A saved competition record, its optional parts read leniently. */
export function toCompetitionRecord(value: unknown): CompetitionRecord | null {
  if (
    !isObject(value) ||
    !isText(value.slug) ||
    !isText(value.sport) ||
    !isText(value.name)
  ) {
    return null;
  }
  const rankings = asList(value.rankings)
    .map(toRanking)
    .filter((ranking): ranking is Ranking => ranking !== null);
  const phases = asList(value.phases)
    .map(toPhase)
    .filter((phase): phase is CompetitionPhase => phase !== null);
  return {
    slug: value.slug,
    sport: value.sport,
    name: value.name,
    ...(isText(value.label) ? { label: value.label } : {}),
    ...(Array.isArray(value.cuts) ? { cuts: value.cuts.filter(isCut) } : {}),
    ...(rankings.length > 0 ? { rankings } : {}),
    ...(isText(value.season) ? { season: value.season } : {}),
    ...(phases.length > 0 ? { phases } : {}),
    ...(isText(value.offer) ? { offer: value.offer } : {}),
  };
}

const LIVE_STATUSES = new Set(['scheduled', 'live', 'finished']);
const isScore = (value: unknown): value is number | null =>
  value === null || (typeof value === 'number' && Number.isInteger(value));

export const isLiveScore = (value: unknown): value is LiveScore =>
  isObject(value) &&
  isText(value.competition) &&
  isText(value.id) &&
  isText(value.at) &&
  typeof value.status === 'string' &&
  LIVE_STATUSES.has(value.status) &&
  isScore(value.homeScore) &&
  isScore(value.awayScore);

/**
 * `live.json` as the app reads it, keeping only well-formed scores (one bad
 * line never drops the others); null when it is not that file at all.
 */
export function toLiveFile(value: unknown): LiveFile | null {
  if (!isObject(value) || value.version !== 1 || !isText(value.generatedAt)) {
    return null;
  }
  return {
    version: 1,
    generatedAt: value.generatedAt,
    scores: asList(value.scores).filter(isLiveScore),
  };
}
