import type {
  CompetitionPhase,
  CompetitionSlug,
  KnockoutTie,
  Match,
  MatchStatus,
  SetScore,
  Standing,
  StandingsCut,
  Team,
  TieSide,
} from '../../src/shared/api/snapshot';
import {
  asList,
  asObject,
  objectsOf,
  toNumber,
  toText,
  type JsonObject,
} from '../../src/shared/lib/json.ts';
import { toChannels, toInstant } from '../football/parseGe.ts';
import {
  readPageContext,
  toSeason,
  toTeam,
  type GeFilter,
} from '../multisport/parseGe.ts';

/**
 * The ge "multisport" table of a football competition with phases: the state
 * championships and the Libertadores. The page embeds every phase: tables
 * (one group or several) with their rows, and knockout brackets with their
 * games (dates, scores, broadcasters). Rounds of the table phases come from
 * the GraphQL service the NFL and NBA collector already asks.
 */

/** A phase as collected: what the app gets, plus the rounds to ask. */
export interface CupPhase extends CompetitionPhase {
  /** Table phases: rounds to ask the matches service for. */
  rounds: number;
}

export interface MultisportCupPage {
  season: string;
  filter: GeFilter;
  phases: CupPhase[];
  teams: Team[];
  standings: Standing[];
  cuts: StandingsCut[];
  /** Knockout games, from the brackets: no request of their own. */
  matches: Match[];
}

/** A football game that started this long ago is over (extra time, penalties). */
export const CUP_MATCH_LENGTH_MS = 2.5 * 60 * 60 * 1000;

const KNOCKOUT = 'mata-mata';

/** ge's "Dois Jogos" is home and away; anything else a single game. */
export const legsOf = (format: string | null) =>
  format?.trim().toLowerCase() === 'dois jogos' ? 2 : 1;

/** "Semifinal · Ida": what a knockout game card shows. */
export function knockoutLabel(phase: string, legs: number, leg: number) {
  if (legs < 2) return phase;
  return `${phase} · ${leg === 1 ? 'Ida' : leg === 2 ? 'Volta' : `Jogo ${leg}`}`;
}

export function toCupStatus(
  moment: string | null,
  startsAt: string,
  now: number,
): MatchStatus {
  if (moment === 'PAST') return 'finished';
  if (moment === 'NOW') return 'live';
  const start = Date.parse(startsAt);
  if (now < start) return 'scheduled';
  return now < start + CUP_MATCH_LENGTH_MS ? 'live' : 'finished';
}

const toPenalties = (raw: unknown): SetScore | null => {
  const penalty = asObject(raw);
  const home = toNumber(penalty.home);
  const away = toNumber(penalty.away);
  return home === null || away === null ? null : { home, away };
};

/**
 * One game of a bracket. Games with no time yet are left out (the app needs
 * an instant), as are the placeholders ge lists before the draw (id 0).
 */
function toBracketMatch(
  raw: JsonObject,
  competition: CompetitionSlug,
  phase: { slug: string; name: string; legs: number },
  leg: number,
  now: number,
): { match: Match; teams: Team[] } | null {
  const id = toNumber(raw.id);
  const day = toText(raw.startDate);
  const hour = toText(raw.startHour)?.slice(0, 5);
  const startsAt = day && hour ? toInstant(`${day}T${hour}`) : null;
  const home = toTeam(raw.firstContestant);
  const away = toTeam(raw.secondContestant);
  if (!id || !startsAt || !home || !away || home.id === '0') return null;
  const status = toCupStatus(toText(raw.moment), startsAt, now);
  const started = status !== 'scheduled';
  const score = asObject(raw.scoreboard);
  const penalties = toPenalties(score.penalty);
  const location = asObject(raw.location);
  return {
    teams: [home, away],
    match: {
      id: String(id),
      competition,
      startsAt,
      round: null,
      roundLabel: knockoutLabel(phase.name, phase.legs, leg),
      homeTeamId: home.id,
      awayTeamId: away.id,
      status,
      homeScore: started ? toNumber(score.home) : null,
      awayScore: started ? toNumber(score.away) : null,
      setScores: [],
      channels: toChannels(
        asList(raw.liveWatchSources).map((s) => asObject(s).name),
      ),
      venue: toText(location.popularName) ?? toText(location.name),
      city: null,
      phase: phase.slug,
      ...(started && penalties ? { penalties } : {}),
    },
  };
}

function toSide(raw: JsonObject): TieSide {
  const team = toTeam(raw.contestantData);
  if (team && team.id !== '0') return { teamId: team.id, label: null };
  return { teamId: null, label: toText(raw.label)?.trim() || null };
}

/** A row's numbers by column slug ("pontos", "gols-pro"…). */
function columnsOf(row: JsonObject): Map<string, number> {
  const columns = new Map<string, number>();
  for (const column of objectsOf(row.standingColumns)) {
    const slug = toText(column.slug);
    const value = toNumber(column.value);
    if (slug && value !== null) columns.set(slug, value);
  }
  return columns;
}

/**
 * The lines across a table, from the zones ge colours (classificationRange):
 * a zone from the top ("Quartas de final", 1–4) draws a line below it; one
 * down to the last place ("Rebaixados", 15–16) a line above it.
 */
export function toCuts(rows: JsonObject[]): StandingsCut[] {
  const last = rows.length;
  const cuts: StandingsCut[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const range = asObject(row.classificationRange);
    const label = toText(range.name)?.trim();
    const from = toNumber(range.initialPosition);
    const to = toNumber(range.finalPosition);
    if (!label || from === null || to === null || seen.has(label)) continue;
    seen.add(label);
    if (from === 1 && to < last) cuts.push({ after: to, label });
    else if (to === last && from > 1) {
      const after = from - 1;
      if (!cuts.some((cut) => cut.after === after)) {
        cuts.push({ after, label, below: true });
      }
    }
  }
  return cuts;
}

/**
 * The phases, tables and brackets the page embeds. Throws when the page has
 * no phase at all (ge changed it); a phase without rows yet (a group stage
 * not drawn) is kept empty.
 */
export function parseMultisportCupPage(
  html: string,
  competition: CompetitionSlug,
  now: number,
): MultisportCupPage {
  const context = readPageContext(html);
  const data = asObject(
    asObject(asObject(context.getStandingData).body).standings,
  );
  const edition = asObject(data.championshipEdition);
  const filter: GeFilter = {
    championshipSlug: toText(asObject(edition.championship).slug) ?? '',
    championshipEditionSlug: toText(edition.slug) ?? '',
    sportSlug: toText(asObject(data.sport).slug) ?? '',
    modalitySlug: toText(asObject(data.modality).slug) ?? '',
    categorySlug: toText(asObject(data.category).slug) ?? '',
  };
  if (Object.values(filter).some((slug) => slug === '')) {
    throw new Error('Cup page changed: championship slugs not found');
  }

  const phases: CupPhase[] = [];
  const teams = new Map<string, Team>();
  const standings: Standing[] = [];
  const matches: Match[] = [];
  let cuts: StandingsCut[] | null = null;
  const addTeam = (team: Team | null) => {
    if (team && team.id !== '0') teams.set(team.id, team);
  };

  for (const entry of objectsOf(data.multisportStandings)) {
    const raw = asObject(entry.phase);
    const slug = toText(raw.slug);
    const name = toText(raw.name)?.trim();
    if (!slug || !name) continue;
    const knockout = toText(raw.type)?.trim().toLowerCase() === KNOCKOUT;
    const current = raw.actual === true;

    if (knockout) {
      const legs = legsOf(toText(raw.format));
      const ties: KnockoutTie[] = [];
      for (const table of objectsOf(entry.standing)) {
        for (const bracket of objectsOf(table.brackets)) {
          const id = toNumber(bracket.id);
          const [home, away] = objectsOf(bracket.contestants);
          if (id === null || !home || !away) continue;
          addTeam(toTeam(home.contestantData));
          addTeam(toTeam(away.contestantData));
          const matchIds: string[] = [];
          objectsOf(bracket.events).forEach((event, index) => {
            const game = toBracketMatch(
              asObject(event.match),
              competition,
              { slug, name, legs },
              index + 1,
              now,
            );
            if (!game) return;
            game.teams.forEach(addTeam);
            matches.push(game.match);
            matchIds.push(game.match.id);
          });
          ties.push({
            id: String(id),
            name: toText(bracket.name)?.trim() || name,
            home: toSide(home),
            away: toSide(away),
            matchIds,
            winnerTeamId: null,
          });
        }
      }
      phases.push({
        slug,
        name,
        kind: 'knockout',
        current,
        legs,
        ties,
        rounds: 0,
      });
      continue;
    }

    let rounds = toNumber(entry.totalRounds) ?? 0;
    let groupSize = 0;
    let phaseCuts: StandingsCut[] | null = null;
    for (const table of objectsOf(entry.standing)) {
      const grouped = table.__typename === 'GroupedRoundRobinStandingData';
      const rows = objectsOf(grouped ? table.ratings : table.standings);
      rounds = Math.max(rounds, toNumber(table.totalRounds) ?? 0);
      groupSize = Math.max(groupSize, rows.length);
      const group = grouped ? toText(table.name)?.trim() : undefined;
      phaseCuts ??= rows.length > 0 ? toCuts(rows) : null;
      cuts ??= phaseCuts;
      for (const row of rows) {
        const team = toTeam(asObject(row.contestant).contestantData);
        const position = toNumber(row.order);
        if (!team || position === null) continue;
        addTeam(team);
        const columns = columnsOf(row);
        standings.push({
          teamId: team.id,
          position,
          points: columns.get('pontos') ?? 0,
          matches: columns.get('jogos') ?? 0,
          wins: columns.get('vitorias') ?? 0,
          draws: columns.get('empates') ?? 0,
          losses: columns.get('derrotas') ?? 0,
          scoredFor: columns.get('gols-pro') ?? 0,
          scoredAgainst: columns.get('gols-contra') ?? 0,
          ...(group ? { group } : {}),
          phase: slug,
        });
      }
    }
    // A group without its round count yet plays everyone once.
    if (rounds === 0 && groupSize > 1) rounds = groupSize - 1;
    phases.push({
      slug,
      name,
      kind: 'table',
      current,
      rounds,
      ...(phaseCuts?.length ? { cuts: phaseCuts } : {}),
    });
  }

  if (phases.length === 0) {
    throw new Error('Cup page changed: no phase found');
  }
  return {
    season: toSeason(toText(edition.name) ?? ''),
    filter,
    phases,
    teams: [...teams.values()],
    standings,
    cuts: cuts ?? [],
    matches,
  };
}

/**
 * Who went through a tie once every game is over: more goals over the games
 * (counted per club, as home and away swap), then the penalties of the last.
 */
export function tieWinner(
  tie: KnockoutTie,
  matchesById: Map<string, Match>,
): string | null {
  const games = tie.matchIds.flatMap((id) => matchesById.get(id) ?? []);
  const last = games[games.length - 1];
  if (!last || games.some((game) => game.status !== 'finished')) return null;
  const goals = new Map<string, number>();
  for (const game of games) {
    if (game.homeScore === null || game.awayScore === null) return null;
    goals.set(
      game.homeTeamId,
      (goals.get(game.homeTeamId) ?? 0) + game.homeScore,
    );
    goals.set(
      game.awayTeamId,
      (goals.get(game.awayTeamId) ?? 0) + game.awayScore,
    );
  }
  const home = goals.get(last.homeTeamId) ?? 0;
  const away = goals.get(last.awayTeamId) ?? 0;
  if (home !== away) return home > away ? last.homeTeamId : last.awayTeamId;
  const { penalties } = last;
  if (!penalties || penalties.home === penalties.away) return null;
  return penalties.home > penalties.away ? last.homeTeamId : last.awayTeamId;
}
