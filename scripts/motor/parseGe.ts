import type {
  CompetitionSlug,
  MatchStatus,
  RaceSession,
  SessionKind,
} from '../../src/shared/api/snapshot';
import {
  asList as rawList,
  asObject,
  parseJson,
  type JsonObject,
} from '../../src/shared/lib/json.ts';
import { normalizeForSearch } from '../../src/shared/lib/search.ts';
import { toChannels, toInstant } from '../football/parseGe.ts';

/**
 * The ge agenda (the service ge.globo.com/agenda queries, one date at a time)
 * lists every Formula 1 session as a "dispute": Brasília date and time, the
 * circuit and the broadcasters, grouped under a championship named after the
 * Grand Prix ("Grande Prêmio do Catar - Fórmula 1"). It has no results.
 */
export const AGENDA_QUERY = `
  query GetMotorsportAgenda($date: Date!) {
    multisportTabAgenda(filter: { date: $date }) {
      championshipsAgenda {
        championship { name }
        now: items(filter: { moment: NOW }) { ...dispute }
        past: items(filter: { moment: PAST }) { ...dispute }
        future: items(filter: { moment: FUTURE }) { ...dispute }
      }
    }
  }
  fragment dispute on DisputeEventKind {
    __typename
    modality { name }
    dispute {
      id startDate startHour moment
      phase { name }
      location { popularName }
      liveWatchSources { name }
    }
  }`;

/** The objects of a list; anything else in it reads as an empty object. */
const asList = (value: unknown): JsonObject[] => rawList(value).map(asObject);

const toText = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

const STATUS: Record<string, MatchStatus> = {
  PAST: 'finished',
  NOW: 'live',
  FUTURE: 'scheduled',
};

/**
 * "Grande Prêmio do Catar - Fórmula 1" → "GP do Catar": the weekend's name
 * without the series (`modality`) ge appends to it.
 */
export function toGrandPrix(championship: string, modality: string): string {
  const series = normalizeForSearch(modality);
  const dash = championship.lastIndexOf(' - ');
  const named =
    dash !== -1 &&
    normalizeForSearch(championship.slice(dash + 3).trim()) === series
      ? championship.slice(0, dash)
      : championship;
  return named.replace(/^Grande Pr[êe]mio\b/i, 'GP').trim();
}

/** What the session is, from its ge name. */
export function toKind(name: string): SessionKind {
  const text = normalizeForSearch(name);
  if (text.includes('treino livre')) return 'practice';
  if (text.includes('classificacao sprint')) return 'sprint-qualifying';
  if (text.includes('sprint')) return 'sprint';
  if (text.includes('classificacao')) return 'qualifying';
  if (text.startsWith('corrida')) return 'race';
  return 'other';
}

/** A weekend key that stays the same across runs: "gp-do-catar-2026". */
export function toGrandPrixId(grandPrix: string, startsAt: string): string {
  const slug = normalizeForSearch(grandPrix)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug}-${startsAt.slice(0, 4)}`;
}

/**
 * The sessions of one series (ge `modality`) in one agenda answer; every
 * other sport and series is skipped. Throws on a service error.
 */
export function parseAgenda(
  json: string,
  competition: CompetitionSlug,
  modality: string,
): RaceSession[] {
  const body = asObject(parseJson(json));
  if (Array.isArray(body.errors) && body.errors.length > 0) {
    throw new Error(`ge agenda: ${JSON.stringify(body.errors).slice(0, 200)}`);
  }
  const tabs = asList(asObject(body.data).multisportTabAgenda);

  const sessions: RaceSession[] = [];
  for (const group of tabs.flatMap((tab) => asList(tab.championshipsAgenda))) {
    const championship = toText(asObject(group.championship).name);
    if (!championship) continue;
    const items = [
      ...asList(group.past),
      ...asList(group.now),
      ...asList(group.future),
    ];
    for (const item of items) {
      if (item.__typename !== 'DisputeEventKind') continue;
      if (toText(asObject(item.modality).name) !== modality) continue;
      const dispute = asObject(item.dispute);
      const id = dispute.id;
      const name = toText(asObject(dispute.phase).name);
      const date = toText(dispute.startDate);
      const hour = toText(dispute.startHour);
      if ((typeof id !== 'number' && typeof id !== 'string') || !name) {
        continue;
      }
      // ge gives Brasília wall-clock time; toInstant adds the offset.
      const startsAt = date && hour ? toInstant(`${date}T${hour}`) : null;
      if (!startsAt) continue;
      const grandPrix = toGrandPrix(championship, modality);
      sessions.push({
        id: String(id),
        competition,
        grandPrixId: toGrandPrixId(grandPrix, startsAt),
        grandPrix,
        name,
        kind: toKind(name),
        startsAt,
        status: STATUS[toText(dispute.moment) ?? ''] ?? 'scheduled',
        channels: toChannels(
          asList(dispute.liveWatchSources).map((source) => source.name),
        ),
        circuit: toText(asObject(dispute.location).popularName),
      });
    }
  }
  return sessions;
}
