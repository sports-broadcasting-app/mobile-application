import type {
  CompetitionData,
  CompetitionPhase,
  KnockoutTie,
  Match,
  Standing,
  StandingsCut,
  Team,
} from '../../src/shared/api/snapshot';
import { addAllGamesChannels } from '../broadcasts.ts';
import { parseChannels } from '../football/parseGe.ts';
import { canReuse, GRAPHQL_URL, roundQuery } from '../multisport/collect.ts';
import { parseMatches, toSeason } from '../multisport/parseGe.ts';
import { needsFullRefresh, refreshMark } from '../refresh.ts';
import { anyInLiveWindow, inLiveWindow } from '../schedule.ts';
import type { SourceIO } from '../source.ts';
import type { Cup, CupAllGamesOn } from './cups.ts';
import {
  CUP_MATCH_LENGTH_MS,
  parseMultisportCupPage,
  tieWinner,
  type CupPhase,
} from './parseMultisportCup.ts';
import {
  parseTableCupPage,
  parseTableCupPhase,
  type TableCupMatch,
} from './parseTableCup.ts';

const TABLE_URL = 'https://api.globoesporte.globo.com/tabela';
const DAY_MS = 24 * 60 * 60 * 1000;
/** Match pages read for broadcasters: games up to this far ahead. */
const CHANNELS_WINDOW_MS = 8 * DAY_MS;
/** At most this many match pages a run (the first phase has 20+ games). */
const CHANNEL_PAGES_PER_RUN = 30;

interface CupOptions {
  live?: boolean;
}

/** "1ª rodada" in a table phase, as the football leagues say it. */
const tableRoundLabel = (round: number) => `${round}ª rodada`;

/**
 * Ties with only the games still in the list (one without a time yet is
 * not there), and who went through.
 */
function settleTies(
  phases: CompetitionPhase[],
  matches: Match[],
): CompetitionPhase[] {
  const byId = new Map(matches.map((match) => [match.id, match]));
  return phases.map((phase) => {
    if (!phase.ties) return phase;
    const ties = phase.ties.map((tie): KnockoutTie => {
      const kept = {
        ...tie,
        matchIds: tie.matchIds.filter((id) => byId.has(id)),
      };
      return { ...kept, winnerTeamId: tieWinner(kept, byId) };
    });
    return { ...phase, ties };
  });
}

/** Broadcasters already found stay when a source answers without them. */
function keepChannels(matches: Match[], previous?: CompetitionData): void {
  const old = new Map(previous?.matches.map((m) => [m.id, m.channels]) ?? []);
  for (const match of matches) {
    if (match.channels.length === 0) match.channels = old.get(match.id) ?? [];
  }
}

/**
 * The games with the cup's every-game channels after the source's ones, only
 * in the phases they are for.
 */
export function addCupChannels(
  matches: Match[],
  allGamesOn: CupAllGamesOn | undefined,
): Match[] {
  if (!allGamesOn) return matches;
  const { phaseStart = '' } = allGamesOn;
  return matches.map((match) => {
    if (!(match.phase ?? '').startsWith(phaseStart)) return match;
    const [withChannels = match] = addAllGamesChannels([match], allGamesOn);
    return withChannels;
  });
}

function toPublished(
  cup: Cup,
  parts: {
    season: string;
    cuts: StandingsCut[];
    teams: Map<string, Team>;
    matches: Match[];
    standings: Standing[];
    phases: CompetitionPhase[];
  },
  full: boolean,
  previous: CompetitionData | undefined,
  now: number,
): CompetitionData {
  const matches = [...addCupChannels(parts.matches, cup.allGamesOn)].sort(
    (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
  );
  return {
    slug: cup.slug,
    sport: 'futebol',
    name: cup.name,
    label: cup.label,
    season: parts.season,
    ...(parts.cuts.length > 0 ? { cuts: parts.cuts } : {}),
    teams: [...parts.teams.values()],
    matches,
    standings: parts.standings,
    phases: settleTies(parts.phases, matches),
    ...(cup.offer ? { offer: cup.offer } : {}),
    ...refreshMark(full, previous, now),
  };
}

const publicPhase = ({ rounds: _rounds, ...phase }: CupPhase) => phase;

/**
 * A cup on the ge multisport table (state championships, Libertadores): the
 * page gives the phases, the tables and the knockout games; each round of a
 * table phase comes from GraphQL, reusing settled rounds of the published
 * file like the NFL and NBA. Table phases ge has not reached are not asked
 * (the service errors on them). Offline, reads `{slug}-classificacao.html`
 * and `{slug}-{phase}-rodada-{n}.json`.
 */
export async function collectMultisportCup(
  cup: Cup,
  io: SourceIO,
  now = Date.now(),
  previous?: CompetitionData,
  { live = false }: CupOptions = {},
): Promise<CompetitionData> {
  const liveRun = live && previous !== undefined && !io.offline;
  const html = await io.get(cup.pageUrl, `${cup.slug}-classificacao.html`);
  const page = parseMultisportCupPage(html, cup.slug, now);
  const teams = new Map(page.teams.map((team) => [team.id, team]));
  const full = !liveRun && (io.offline || needsFullRefresh(previous, now));

  const published = new Map<string, Match[]>();
  if (previous && !full) {
    for (const match of previous.matches) {
      if (!match.phase || match.round === null) continue;
      const key = `${match.phase}#${match.round}`;
      published.set(key, [...(published.get(key) ?? []), match]);
    }
  }

  const current = page.phases.findIndex((phase) => phase.current);
  const fetched: Match[] = [];
  let asked = 0;
  let kept = 0;
  for (const [index, phase] of page.phases.entries()) {
    if (phase.kind !== 'table' || (current !== -1 && index > current)) continue;
    for (let round = 1; round <= phase.rounds; round++) {
      const old = published.get(`${phase.slug}#${round}`) ?? [];
      const keepForLive = liveRun && !anyInLiveWindow(old, 'futebol', now);
      if (keepForLive || canReuse(old, now)) {
        fetched.push(...old);
        kept++;
        continue;
      }
      const json = await io.post(
        GRAPHQL_URL,
        roundQuery(page.filter, phase, round),
        `${cup.slug}-${phase.slug}-rodada-${round}.json`,
      );
      if (json === null) continue;
      asked++;
      const parsed = parseMatches(
        json,
        { number: round, label: tableRoundLabel(round) },
        cup.slug,
        now,
        { matchLengthMs: CUP_MATCH_LENGTH_MS },
      );
      for (const team of parsed.teams) {
        if (!teams.has(team.id)) teams.set(team.id, team);
      }
      for (const match of parsed.matches) {
        fetched.push({ ...match, phase: phase.slug });
      }
    }
  }
  console.log(
    `${cup.label}: ${page.phases.length} phases, ${asked} rounds asked, ${kept} kept${full ? ' (full refresh)' : ''}`,
  );

  // A knockout game from the page wins over a round's copy of it.
  const byId = new Map([...fetched, ...page.matches].map((m) => [m.id, m]));
  const matches = [...byId.values()];
  keepChannels(matches, previous);
  return toPublished(
    cup,
    {
      season: page.season,
      cuts: page.cuts,
      teams,
      matches,
      standings: page.standings,
      phases: page.phases.map(publicPhase),
    },
    full,
    previous,
    now,
  );
}

/**
 * A cup on the older ge table service (Copa do Brasil): the page names the
 * table and its phases, one request per phase gives its ties and games
 * (`…/fase/<slug>/classificacao/`), and each game's page lists the
 * broadcasters (games up to 8 days ahead). A live run asks only the current
 * phase and keeps the others as published. Offline, reads
 * `{slug}-tabela.html`, `{slug}-fase-{phase}.json` and the optional
 * `{slug}-jogo-{id}.html`.
 */
export async function collectTableCup(
  cup: Cup,
  io: SourceIO,
  now = Date.now(),
  previous?: CompetitionData,
  { live = false }: CupOptions = {},
): Promise<CompetitionData> {
  const liveRun = live && previous !== undefined && !io.offline;
  const html = await io.get(cup.pageUrl, `${cup.slug}-tabela.html`);
  const page = parseTableCupPage(html);
  const full = !liveRun && (io.offline || needsFullRefresh(previous, now));
  const previousPhases = new Map(
    (previous?.phases ?? []).map((phase) => [phase.slug, phase]),
  );

  const teams = new Map<string, Team>();
  const phases: CompetitionPhase[] = [];
  const entries: TableCupMatch[] = [];
  for (const phase of page.phases) {
    const old = previousPhases.get(phase.slug);
    if (liveRun && !phase.current && old) {
      // Kept as published, games and all.
      phases.push({ ...old, current: phase.current });
      const ids = new Set(old.ties?.flatMap((tie) => tie.matchIds) ?? []);
      for (const match of previous?.matches ?? []) {
        if (ids.has(match.id))
          entries.push({ match: { ...match }, pageUrl: null });
      }
      continue;
    }
    const json = await io.find(
      `${TABLE_URL}/${page.tableId}/fase/${phase.slug}/classificacao/`,
      `${cup.slug}-fase-${phase.slug}.json`,
    );
    if (json === null) {
      if (old) phases.push({ ...old, current: phase.current });
      continue;
    }
    const parsed = parseTableCupPhase(json, cup.slug, phase, now);
    phases.push({
      slug: phase.slug,
      name: phase.name,
      kind: 'knockout',
      current: phase.current,
      legs: parsed.legs,
      ties: parsed.ties,
    });
    entries.push(...parsed.matches);
    for (const team of parsed.teams) teams.set(team.id, team);
  }
  for (const { match } of entries) {
    for (const id of [match.homeTeamId, match.awayTeamId]) {
      const team = previous?.teams.find((t) => t.id === id);
      if (!teams.has(id) && team) teams.set(id, team);
    }
  }

  // Broadcasters: from each game's page, for the next days' games.
  const matches = entries.map(({ match }) => match);
  keepChannels(matches, previous);
  let pages = 0;
  for (const { match, pageUrl } of entries) {
    if (pages >= (io.offline ? Infinity : CHANNEL_PAGES_PER_RUN)) break;
    if (match.status === 'finished') continue;
    if (Date.parse(match.startsAt) - now > CHANNELS_WINDOW_MS) continue;
    if (liveRun && !inLiveWindow(match, 'futebol', now)) continue;
    if (!pageUrl && !io.offline) continue;
    const page = await io.find(
      pageUrl ?? '',
      `${cup.slug}-jogo-${match.id}.html`,
    );
    if (page === null) continue;
    pages++;
    const channels = parseChannels(page);
    if (channels.length > 0) match.channels = channels;
  }
  console.log(
    `${cup.label}: ${phases.length} phases, ${matches.length} games, ${pages} match pages`,
  );

  return toPublished(
    cup,
    {
      season: toSeason(page.editionName),
      cuts: [],
      teams,
      matches,
      standings: [],
      phases,
    },
    full,
    previous,
    now,
  );
}

/** The collector of a cup's ge format. */
export function collectCup(
  cup: Cup,
  io: SourceIO,
  now = Date.now(),
  previous?: CompetitionData,
  options: CupOptions = {},
): Promise<CompetitionData> {
  return cup.format === 'table'
    ? collectTableCup(cup, io, now, previous, options)
    : collectMultisportCup(cup, io, now, previous, options);
}
