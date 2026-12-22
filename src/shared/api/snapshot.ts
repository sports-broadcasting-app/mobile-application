export type Sport =
  'volei' | 'futebol' | 'futebol-americano' | 'basquete' | 'automobilismo';

/**
 * A competition's id ("serie-a", "f1"). Any text: a competition added to the
 * collector reaches the app without an app release, as long as its sport is
 * one the app knows (`SPORTS`). The six of 1.5 are also built into the app
 * (`BUILT_IN_COMPETITIONS`).
 */
export type CompetitionSlug = string;

export type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed';

export interface Team {
  id: string;
  name: string;
  code: string;
  badgeUrl: string | null;
}

export interface SetScore {
  home: number;
  away: number;
}

export type MatchEventType = 'goal' | 'own-goal' | 'red-card';

/**
 * A goal or a sending-off, from the ge live feed of a football match.
 * Football only; nothing else in the feed is kept.
 */
export interface MatchEvent {
  type: MatchEventType;
  /**
   * The side the event counts for. A goal counts for the side that scored,
   * so an own goal counts for the opponent of the player; a red card belongs
   * to the player's side.
   */
  side: 'home' | 'away';
  /** The player's popular name, as ge shows it ("Jorginho"). */
  player: string;
  /** ge's period code: "1T" and "2T", or extra time codes in knockouts. */
  period: string;
  /**
   * The minute of the period counted from 1, as football does: 00:30 is the
   * 1st minute and 26:29 the 27th. Stoppage time runs past 45 (49 in the
   * 2nd half is shown as 45+4).
   */
  minute: number;
}

export interface Match {
  id: string;
  competition: CompetitionSlug;
  /** ISO 8601 with offset. Always compare as an instant, never as text. */
  startsAt: string;
  round: number | null;
  roundLabel: string;
  homeTeamId: string;
  awayTeamId: string;
  status: MatchStatus;
  /** Sets in volleyball, goals in football. Null until the match starts. */
  homeScore: number | null;
  awayScore: number | null;
  /** Volleyball only; empty in football. */
  setScores: SetScore[];
  channels: string[];
  venue: string | null;
  city: string | null;
  /**
   * NBA and NFL: points per quarter, then each overtime (NBA from
   * API-Sports after the game; NFL from Big Balls, also during the game,
   * one entry per quarter played so far). They add up to the score.
   */
  periodScores?: SetScore[];
  /**
   * Football: goals and red cards in order. Absent when not collected yet;
   * for a finished match it is only kept when its goals add up to the score.
   */
  events?: MatchEvent[];
  /**
   * The `CompetitionPhase.slug` the game belongs to, in competitions with
   * phases (state championships, cups). Absent elsewhere.
   */
  phase?: string;
  /** A knockout game decided on penalties: the shoot-out score. */
  penalties?: SetScore;
}

/**
 * One side of a knockout tie: the team once it is known, else the source's
 * words for who it will be ("1º A", "Venc. Quartas 1 ou 2", "Sorteio").
 */
export interface TieSide {
  teamId: string | null;
  label: string | null;
}

/** Two sides and their games (one, or home and away). */
export interface KnockoutTie {
  id: string;
  /** As the source names it: "Quartas 1", "Chave 8", "Final". */
  name: string;
  home: TieSide;
  away: TieSide;
  /** The games of the tie in `matches`, in order (first leg first). */
  matchIds: string[];
  /** Who went through, once every game is over. */
  winnerTeamId: string | null;
}

/**
 * A stage of a competition with phases: a table (one group or several) or
 * a knockout round. Standings and games name their phase by its slug.
 */
export interface CompetitionPhase {
  slug: string;
  /** "Taça Guanabara", "Quartas de final", "Fase de grupos". */
  name: string;
  kind: 'table' | 'knockout';
  /** The stage the competition is in now. */
  current: boolean;
  /** Table: the lines across it (who goes on, who goes down). */
  cuts?: StandingsCut[];
  /** Knockout: 1 for a single game, 2 for home and away. */
  legs?: number;
  /** Knockout: the ties, in the source's order. */
  ties?: KnockoutTie[];
}

/** What a motorsport session is, read from its ge name. */
export type SessionKind =
  'practice' | 'sprint-qualifying' | 'sprint' | 'qualifying' | 'race' | 'other';

/**
 * One session of a race weekend (Formula 1): no teams and no score, only
 * when it starts and where it is shown. Sessions of one Grand Prix share
 * `grandPrixId`.
 */
export interface RaceSession {
  /** ge's id of the session. */
  id: string;
  competition: CompetitionSlug;
  /** The weekend it belongs to, stable across runs ("gp-do-catar-2026"). */
  grandPrixId: string;
  /** "GP do Catar". */
  grandPrix: string;
  /** As ge names it: "1º treino livre", "Classificação Sprint", "Corrida". */
  name: string;
  kind: SessionKind;
  /** ISO 8601 with offset. Always compare as an instant, never as text. */
  startsAt: string;
  status: MatchStatus;
  channels: string[];
  /** "Circuito Internacional de Lusail". */
  circuit: string | null;
}

export interface Standing {
  teamId: string;
  position: number;
  points: number;
  matches: number;
  wins: number;
  /** Always 0 in volleyball. */
  draws: number;
  losses: number;
  /** Sets in volleyball, goals in football, points in American football. */
  scoredFor: number;
  scoredAgainst: number;
  /**
   * The division the table is split into ("AFC Leste"); `position` then
   * counts within it. Absent when the competition has a single table.
   */
  group?: string;
  /**
   * The `CompetitionPhase.slug` of the table, in competitions with phases:
   * a club may be in two (the first phase and a relegation group).
   */
  phase?: string;
}

/**
 * A line across the standings after a position (inside each group): who
 * goes to the playoffs, who goes down. Only rules that hold every season.
 */
export interface StandingsCut {
  after: number;
  label: string;
  /** The line marks those below it (relegation), not those above. */
  below?: boolean;
}

/** One line of a motorsport table: a driver, a rider, a team or a maker. */
export interface RankingRow {
  position: number;
  /** "Lando Norris", "McLaren". */
  name: string;
  /** The team of a driver ("McLaren"); null in a table of teams. */
  team: string | null;
  points: number;
  /** Wins this season, when the source gives them. */
  wins?: number;
}

/**
 * A motorsport standings table. A series has several: Formula 1 drivers
 * and teams; MotoGP riders, teams and makers; WEC drivers and teams per
 * class ("Pilotos · Hypercar").
 */
export interface Ranking {
  /** Stable within the series: "pilotos", "equipes", "pilotos-hypercar". */
  id: string;
  /** As the app shows it: "Pilotos", "Equipes", "Pilotos · Hypercar". */
  title: string;
  rows: RankingRow[];
  /**
   * When the source last changed the table (ISO instant). ge updates the
   * F1 tables by hand, hours after a race: the app says when.
   */
  updatedAt?: string;
}

/** A club in a transfer. `teamId` is null for clubs outside the competition. */
export interface TransferClub {
  teamId: string | null;
  name: string;
}

export interface Transfer {
  id: string;
  athleteName: string;
  position: string | null;
  from: TransferClub;
  to: TransferClub;
  /** Calendar date `YYYY-MM-DD`, not an instant. */
  date: string | null;
  loan: boolean;
  /** The news article the transfer was taken from. */
  sourceUrl: string;
}

export interface CompetitionData {
  slug: CompetitionSlug;
  sport: Sport;
  name: string;
  /** Short name, for chips and match cards ("Brasileirão", "F1"). */
  label?: string;
  /** "2026/27" for the Superliga, "2026" for the Brasileirão. */
  season: string;
  /**
   * Lines across the standings (relegation, playoffs). Absent: the app's own
   * for the competitions it ships with, none for the others.
   */
  cuts?: StandingsCut[];
  teams: Team[];
  matches: Match[];
  standings: Standing[];
  /** Optional until the collector has a source for transfers. */
  transfers?: Transfer[];
  /**
   * When this competition was last collected. Older than `generatedAt` when
   * its source failed and the collector kept the published data.
   */
  updatedAt?: string;
  /**
   * When every round was last fetched. The ge leagues (football, NFL, NBA)
   * reuse settled rounds in between and ask for all of them again about once
   * a week (`scripts/refresh.ts`).
   */
  fullRefreshAt?: string;
  /**
   * Collector bookkeeping, ignored by the app: when each paid-API date was
   * last asked ("2026-11-22" → ISO instant), so frequent live runs do not
   * spend the daily quota asking the same date again and again.
   */
  sourceChecks?: Record<string, string>;
  /**
   * Motorsport: the sessions of each race weekend. A competition with
   * sessions has no teams, matches or standings.
   */
  sessions?: RaceSession[];
  /** Motorsport: the standings tables (drivers, teams…), in display order. */
  rankings?: Ranking[];
  /**
   * The stages of a competition that is not one table (state championships,
   * cups), in order. Absent: the standings are the whole season.
   */
  phases?: CompetitionPhase[];
  /**
   * Competitions offered together and never followed by themselves
   * ("Estaduais"): the app asks once which of them to follow (2.1 OTA on).
   */
  offer?: string;
}

export interface Snapshot {
  version: 2;
  generatedAt: string;
  /** Competitions with teams. Builds before 1.5 read only these. */
  competitions: CompetitionData[];
  /**
   * Competitions without teams (Formula 1), published apart: builds before
   * 1.5 reject the whole file when an entry of `competitions` has no teams,
   * and ignore this key.
   */
  series?: CompetitionData[];
  /**
   * Competitions with phases (cups, state championships), published apart:
   * builds before the 2.1 OTA ignore this key, so they neither follow them
   * by sport nor mix every phase in one table (2.1 OTA on).
   */
  phased?: CompetitionData[];
}

/**
 * A game the live Worker may follow: written by the collector in
 * `live-plan.json` (the next hours' games of the sources with a live score),
 * so the Worker never reads the whole snapshot.
 */
export interface PlannedGame {
  competition: CompetitionSlug;
  sport: Sport;
  id: string;
  startsAt: string;
  status: MatchStatus;
  /** ge round of a football game: the Worker asks that round. */
  round: number | null;
  /** Club names and codes, to find an NFL game at Big Balls. */
  home: { name: string; code: string };
  away: { name: string; code: string };
  /**
   * The game's id at football-data.org, found by the collector (league,
   * kickoff and clubs): the Worker asks for it when ge has no live score.
   */
  footballDataId?: number;
}

export interface LivePlan {
  version: 1;
  generatedAt: string;
  /** ge table service phase URL per football league (`…/fase/<slug>`). */
  geTables: Record<CompetitionSlug, string>;
  games: PlannedGame[];
}

/** One game's score as the live Worker last read it. */
export interface LiveScore {
  competition: CompetitionSlug;
  id: string;
  status: 'scheduled' | 'live' | 'finished';
  homeScore: number | null;
  awayScore: number | null;
  /** When the Worker read it: older entries lose to the snapshot. */
  at: string;
}

/** `live.json`: the scores of the games on now, rewritten every minute. */
export interface LiveFile {
  version: 1;
  generatedAt: string;
  scores: LiveScore[];
}
