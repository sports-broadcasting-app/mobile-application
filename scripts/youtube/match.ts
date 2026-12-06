import type {
  CompetitionData,
  Match,
  Team,
} from '../../src/shared/api/snapshot';

/** A live broadcast on a YouTube channel: what it is called and when. */
export interface Stream {
  /** The broadcaster as the app shows it: "CazéTV", "SportyNet". */
  channel: string;
  title: string;
  /** Scheduled (or actual) start of the broadcast, ms. */
  startMs: number;
}

/**
 * A broadcast opens before kickoff (CazéTV's pre-game runs up to ~3 h) and
 * never long after it: a stream starting in this window around a game's
 * start can be that game.
 */
export const BEFORE_KICKOFF_MS = 5 * 60 * 60 * 1000;
export const AFTER_KICKOFF_MS = 60 * 60 * 1000;

/** Replays, highlights and other uploads that are not the live game. */
const NOT_LIVE = /\b(reprise|melhores momentos|compacto|gols de|resumo)\b/;

/**
 * Names the channels write differently from ge, by normalized ge name:
 * "INTER DE MILÃO" for Internazionale, SportyNet's "VILLAREAL".
 */
const ALIASES: Record<string, string[]> = {
  internazionale: ['inter'],
  villarreal: ['villareal'],
  'deportivo la coruna': ['deportivo a coruna', 'deportivo'],
  'athletic bilbao': ['athletic club'],
  'manchester united': ['man united', 'man utd'],
  'manchester city': ['man city'],
  tottenham: ['tottenham hotspur', 'spurs'],
};

/** Lowercase, no accents (ñ too), only letters and digits between spaces. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Whether a title names a team: its words of four letters or more are all
 * there ("Athletic Bilbao" in "ATHLETIC CLUB BILBAO", "Betis" in "REAL
 * BETIS"), or one of its aliases is, as whole words.
 */
export function namesTeam(title: string, team: Team): boolean {
  const words = ` ${normalize(title)} `;
  const name = normalize(team.name);
  const has = (phrase: string) => words.includes(` ${phrase} `);
  const long = name.split(' ').filter((word) => word.length >= 4);
  if (long.length > 0 && long.every(has)) return true;
  if (long.length === 0 && has(name)) return true;
  return (ALIASES[name] ?? []).some(has);
}

/** The game a broadcast is: both teams in its title, starting around it. */
export function streamMatch(
  stream: Stream,
  matches: Match[],
  teamsById: Map<string, Team>,
): Match | null {
  if (NOT_LIVE.test(normalize(stream.title))) return null;
  const found = matches.filter((match) => {
    const kickoff = Date.parse(match.startsAt);
    if (
      stream.startMs < kickoff - BEFORE_KICKOFF_MS ||
      stream.startMs > kickoff + AFTER_KICKOFF_MS
    ) {
      return false;
    }
    const home = teamsById.get(match.homeTeamId);
    const away = teamsById.get(match.awayTeamId);
    return (
      home !== undefined &&
      away !== undefined &&
      namesTeam(stream.title, home) &&
      namesTeam(stream.title, away)
    );
  });
  // Two candidates (the same clubs twice in a few hours) is a guess: skip.
  const [only, ...others] = found;
  return only && others.length === 0 ? only : null;
}

/**
 * Adds each broadcast's channel to its game, after the source's channels,
 * in every competition with teams. Returns how many games got one.
 */
export function applyStreams(
  competitions: CompetitionData[],
  streams: Stream[],
): number {
  let added = 0;
  for (const competition of competitions) {
    if (competition.sessions) continue;
    const teamsById = new Map(competition.teams.map((team) => [team.id, team]));
    for (const stream of streams) {
      const match = streamMatch(stream, competition.matches, teamsById);
      if (match && !match.channels.includes(stream.channel)) {
        match.channels = [...match.channels, stream.channel];
        added++;
      }
    }
  }
  return added;
}

/**
 * Channels found on YouTube in earlier runs, for games still in the file:
 * a stream leaves the channel's recent list a while after it airs, and the
 * game keeps its channel.
 */
export function keepStreamChannels(
  competitions: CompetitionData[],
  previous: CompetitionData[],
  channels: string[],
): void {
  const before = new Map<string, string[]>();
  for (const competition of previous) {
    for (const match of competition.matches) {
      const kept = match.channels.filter((name) => channels.includes(name));
      if (kept.length > 0) before.set(`${competition.slug}:${match.id}`, kept);
    }
  }
  for (const competition of competitions) {
    for (const match of competition.matches) {
      for (const name of before.get(`${competition.slug}:${match.id}`) ?? []) {
        if (!match.channels.includes(name)) {
          match.channels = [...match.channels, name];
        }
      }
    }
  }
}
