import type {
  CompetitionData,
  MatchEvent,
} from '../../src/shared/api/snapshot';
import type { SourceIO } from '../source.ts';
import {
  isSettled,
  matchesByRound,
  needsFullRefresh,
  refreshMark,
} from '../refresh.ts';
import { inLiveWindow } from '../schedule.ts';
import {
  eventsMatchScore,
  parseChannels,
  parseEvents,
  parseRound,
  parseStandings,
  parseTablePage,
  type RoundMatch,
} from './parseGe.ts';
import type { FootballLeague } from './leagues.ts';
/** The public service behind the ge championship page. */
const TABLE_URL = 'https://api.globoesporte.globo.com/tabela';
/** Broadcasters are only announced close to the match. */
const CHANNELS_WINDOW_MS = 8 * 24 * 60 * 60 * 1000;
/**
 * Finished matches still without events whose page is read per run, most
 * recent first: the season's history fills in over a few runs instead of
 * one run asking for 350 pages.
 */
const EVENTS_BACKFILL_PER_RUN = 20;

function needsChannels({ match, pageUrl }: RoundMatch, now: number): boolean {
  if (!pageUrl || match.status === 'finished') return false;
  return Date.parse(match.startsAt) - now < CHANNELS_WINDOW_MS;
}

/**
 * Events from the published file, kept only while they still add up to the
 * score (a corrected score makes the match be read again).
 */
function reusableEvents(
  previous: CompetitionData | undefined,
): Map<string, MatchEvent[]> {
  const reusable = new Map<string, MatchEvent[]>();
  for (const match of previous?.matches ?? []) {
    if (match.status === 'finished' && match.events) {
      reusable.set(match.id, match.events);
    }
  }
  return reusable;
}

/**
 * A football league from ge (`FOOTBALL_LEAGUES`): the championship page
 * names the table, the table service gives standings and rounds, and each
 * match page lists the broadcasters and the live feed (goals, red cards).
 * Throws when ge's phase is not round-robin ("Pontos Corridos",
 * `parseTablePage`), so a cup, or a league in its knockout stage, is left
 * out (or kept as published) instead of published half right. Offline,
 * reads `{slug}-tabela.html`, `{slug}-classificacao.json`,
 * `{slug}-rodada-{n}.json` and the optional `{slug}-jogo-{id}.html`.
 * `previous` (the published competition) lends the events of finished
 * matches, so their pages are read once. With `live` (and `previous`), only
 * the rounds with a game in its window are asked and only those games' pages
 * read; every other round, and the broadcasters already found, come from
 * `previous`.
 */
export async function collectFootballLeague(
  league: FootballLeague,
  io: SourceIO,
  now = Date.now(),
  previous?: CompetitionData,
  {
    live = false,
    onTable,
  }: {
    live?: boolean;
    /** Gets the ge table phase URL (`…/fase/<slug>`), for the live plan. */
    onTable?: (phaseUrl: string) => void;
  } = {},
): Promise<CompetitionData> {
  const liveRun = live && previous !== undefined && !io.offline;
  const previousById = new Map(previous?.matches.map((m) => [m.id, m]) ?? []);
  const liveRounds = new Set(
    (previous?.matches ?? [])
      .filter((m) => inLiveWindow(m, 'futebol', now))
      .map((m) => m.round),
  );
  const { slug, name, label, pageUrl, cuts } = league;
  const matchPageFile = (id: string) => `${slug}-jogo-${id}.html`;
  const pageHtml = await io.get(pageUrl, `${slug}-tabela.html`);
  const page = parseTablePage(pageHtml, league.leaguePhase);
  const phaseUrl = `${TABLE_URL}/${page.tableId}/fase/${page.phaseSlug}`;
  onTable?.(phaseUrl);

  const standingsJson = await io.get(
    `${phaseUrl}/classificacao/`,
    `${slug}-classificacao.json`,
  );
  const { teams, standings } = parseStandings(standingsJson);
  const knownTeams = new Map(teams.map((team) => [team.id, team]));

  // A full run asks only the rounds not over yet, and every round once a
  // week (`needsFullRefresh`); a live run only those in its window.
  const full = !liveRun && (io.offline || needsFullRefresh(previous, now));
  const published = matchesByRound(previous);
  const rounds: RoundMatch[] = [];
  let asked = 0;
  let kept = 0;
  for (let round = 1; round <= page.lastRound; round++) {
    const old = published.get(round) ?? [];
    const keep = liveRun
      ? !liveRounds.has(round)
      : !full && isSettled(old, now);
    if (keep) {
      // Kept as published; no page to read (pageUrl null).
      for (const match of old) {
        rounds.push({ match: { ...match }, pageUrl: null });
      }
      kept++;
      continue;
    }
    const json = await io.find(
      `${phaseUrl}/rodada/${round}/jogos/`,
      `${slug}-rodada-${round}.json`,
    );
    if (json === null) continue;
    asked++;
    const parsed = parseRound(json, round, slug, now);
    if (liveRun) {
      // Broadcasters of games outside the window are not read again.
      for (const { match } of parsed.matches) {
        match.channels = previousById.get(match.id)?.channels ?? [];
      }
    }
    rounds.push(...parsed.matches);
    for (const team of parsed.teams) {
      if (!knownTeams.has(team.id)) knownTeams.set(team.id, team);
    }
  }

  console.log(
    `${label}: ${asked} rounds asked, ${kept} kept${full ? ' (full refresh)' : ''}`,
  );

  // Events: live matches always; finished ones from the published file, or
  // read once (a bounded number per run) when they have none yet. Rounds
  // kept as published have no page link, so older games without events
  // wait for the weekly full pass.
  const reusable = reusableEvents(previous);
  const backfill = new Set(
    rounds
      .filter(
        ({ match, pageUrl }) =>
          pageUrl && match.status === 'finished' && !reusable.has(match.id),
      )
      .sort(
        (a, b) => Date.parse(b.match.startsAt) - Date.parse(a.match.startsAt),
      )
      .slice(0, io.offline ? Infinity : EVENTS_BACKFILL_PER_RUN)
      .map(({ match }) => match.id),
  );
  let eventPages = 0;
  let keptEvents = 0;

  for (const entry of rounds) {
    const { match } = entry;
    const kept = reusable.get(match.id);
    if (
      kept &&
      match.status === 'finished' &&
      eventsMatchScore(kept, match.homeScore, match.awayScore)
    ) {
      match.events = kept;
      keptEvents++;
    }

    const channels =
      needsChannels(entry, now) &&
      (!liveRun || inLiveWindow(match, 'futebol', now));
    const events =
      !match.events &&
      Boolean(entry.pageUrl) &&
      (match.status === 'live' || backfill.has(match.id));
    if (!channels && !events) continue;

    // Offline, the saved page stands in even when ge gave no link.
    const html =
      entry.pageUrl || io.offline
        ? await io.find(entry.pageUrl ?? '', matchPageFile(match.id))
        : null;
    if (html === null) continue;
    if (channels) match.channels = parseChannels(html);
    if (!events) continue;

    eventPages++;
    const parsed = parseEvents(html, match.homeTeamId, match.awayTeamId);
    // A live feed may lag the score; a finished one must add up, or it is
    // left out and read again next run.
    if (
      parsed &&
      (match.status === 'live' ||
        eventsMatchScore(parsed, match.homeScore, match.awayScore))
    ) {
      match.events = parsed;
    } else if (parsed) {
      console.log(
        `${label}: events of match ${match.id} do not add up to ${match.homeScore}x${match.awayScore}, left out`,
      );
    }
  }
  console.log(
    `${label}: ${eventPages} match pages read for events, ${keptEvents} kept`,
  );

  const matches = rounds
    .map((entry) => entry.match)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  // Channels that show every game in Brazil, after the ones ge lists.
  for (const match of matches) {
    for (const channel of league.allGamesOn?.channels ?? []) {
      if (!match.channels.includes(channel)) {
        match.channels = [...match.channels, channel];
      }
    }
  }
  const season =
    page.editionName.match(/\d{4}/)?.[0] ?? String(new Date(now).getFullYear());

  return {
    slug,
    sport: 'futebol',
    name,
    label,
    season,
    cuts,
    teams: [...knownTeams.values()],
    matches,
    standings,
    ...refreshMark(full, previous, now),
  };
}
