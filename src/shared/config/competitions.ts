import { useSyncExternalStore } from 'react';
import type {
  CompetitionSlug,
  Sport,
  Standing,
  StandingsCut,
} from '@/shared/api/snapshot';

export type { StandingsCut };

export interface CompetitionInfo {
  slug: CompetitionSlug;
  sport: Sport;
  /** Full name, for titles. */
  name: string;
  /** Short name, for filter chips and match cards. */
  label: string;
  /** Lines across the standings (playoffs, relegation), inside each group. */
  cuts: StandingsCut[];
  /** The season the file has ("2027", "2026/27"); none before it is read. */
  season?: string | undefined;
  /**
   * The group it is offered in ("Estaduais"): never followed by itself, the
   * Home asks once which of the group to follow (`OfferScreen`).
   */
  offer?: string | undefined;
}

/**
 * The competitions this build ships with, in display order: what the app
 * shows before (or without) the published file naming them.
 */
export const BUILT_IN_COMPETITIONS: CompetitionInfo[] = [
  {
    slug: 'masculina',
    sport: 'volei',
    name: 'Superliga Masculina',
    label: 'Superliga M',
    // 12 teams; the top 8 play the quarterfinals.
    cuts: [{ after: 8, label: 'Playoffs' }],
  },
  {
    slug: 'feminina',
    sport: 'volei',
    name: 'Superliga Feminina',
    label: 'Superliga F',
    cuts: [{ after: 8, label: 'Playoffs' }],
  },
  {
    slug: 'serie-a',
    sport: 'futebol',
    name: 'Brasileirão Série A',
    label: 'Brasileirão',
    // 20 teams; the last 4 go down.
    cuts: [{ after: 16, label: 'Rebaixamento', below: true }],
  },
  {
    slug: 'nfl',
    sport: 'futebol-americano',
    name: 'NFL',
    label: 'NFL',
    // Divisions: the playoff picture is per conference, not shown here.
    cuts: [],
  },
  {
    slug: 'nba',
    sport: 'basquete',
    name: 'NBA',
    label: 'NBA',
    // Per conference: 1–6 straight to the playoffs, 7–10 in the play-in.
    cuts: [
      { after: 6, label: 'Playoffs' },
      { after: 10, label: 'Play-in' },
    ],
  },
  {
    slug: 'f1',
    sport: 'automobilismo',
    name: 'Fórmula 1',
    label: 'F1',
    cuts: [],
  },
];

export interface SportInfo {
  sport: Sport;
  name: string;
  /**
   * Configurações names its competitions even when it has only one: football
   * and motorsport are umbrellas (Brasileirão, Fórmula 1, more to come).
   * Basketball (NBA) and American football (NFL) are one league each, so the
   * sport row says it all. With two or more competitions they always show.
   */
  listsCompetitions: boolean;
}

/**
 * Sport names, in the order the pickers group them (alphabetical). Icons:
 * SportIcon. The id `automobilismo` stays as published (build 1.5 reads
 * it); only the name says "Esporte a motor", the umbrella of F1 and the
 * series to come (MotoGP, WEC).
 */
export const SPORTS: SportInfo[] = [
  { sport: 'basquete', name: 'Basquete', listsCompetitions: false },
  { sport: 'automobilismo', name: 'Esporte a motor', listsCompetitions: true },
  { sport: 'futebol', name: 'Futebol', listsCompetitions: true },
  {
    sport: 'futebol-americano',
    name: 'Futebol americano',
    listsCompetitions: false,
  },
  { sport: 'volei', name: 'Vôlei', listsCompetitions: true },
];

export function getSport(sport: Sport): SportInfo {
  const info = SPORTS.find((entry) => entry.sport === sport);
  if (!info) throw new Error(`Unknown sport: ${sport}`);
  return info;
}

/** A sport this build can show (icon, table columns). */
export function isSport(value: unknown): value is Sport {
  return SPORTS.some((entry) => entry.sport === value);
}

/** First in display order: the pick before any is made. */
export const DEFAULT_COMPETITION: CompetitionSlug = 'masculina';

/**
 * What the published file says of a competition, as the catalog takes it
 * (a `CompetitionData`, or the record saved of one).
 */
export interface CatalogEntry {
  slug: CompetitionSlug;
  /** Text: a sport this build does not know is not shown. */
  sport: string;
  name: string;
  label?: string | undefined;
  cuts?: StandingsCut[] | undefined;
  season?: string | undefined;
  offer?: string | undefined;
}

/**
 * Whether the file's competition can be shown: a sport this build knows,
 * and a slug that cannot be taken for a Home filter ("todos", a sport).
 */
export function isShowable<T extends CatalogEntry>(
  entry: T,
): entry is T & { sport: Sport } {
  return (
    isSport(entry.sport) &&
    entry.slug.trim() !== '' &&
    entry.slug !== 'todos' &&
    !isSport(entry.slug) &&
    entry.name.trim() !== ''
  );
}

/** The entry's season and offer group, when the file gives them. */
const seasonOf = ({ season, offer }: CatalogEntry) => ({
  ...(season?.trim() ? { season: season.trim() } : {}),
  ...(offer?.trim() ? { offer: offer.trim() } : {}),
});

/**
 * The competitions to show: the built-in ones in their order, with what the
 * file says of them (name, short name, lines), then the file's others of a
 * known sport, in the file's order. A built-in one keeps its sport. With no
 * file yet (or none saved), the built-in list.
 */
export function toCatalog(entries: CatalogEntry[]): CompetitionInfo[] {
  const fromFile = new Map(
    entries.filter(isShowable).map((entry) => [entry.slug, entry]),
  );
  const merge = (base: CompetitionInfo): CompetitionInfo => {
    const entry = fromFile.get(base.slug);
    if (!entry) return base;
    return {
      ...base,
      name: entry.name,
      label: entry.label?.trim() || base.label,
      cuts: entry.cuts ?? base.cuts,
      ...seasonOf(entry),
    };
  };
  const builtIn = new Set(BUILT_IN_COMPETITIONS.map((info) => info.slug));
  const added = [...fromFile.values()]
    .filter((entry) => !builtIn.has(entry.slug))
    .map((entry): CompetitionInfo => ({
      slug: entry.slug,
      sport: entry.sport,
      name: entry.name,
      label: entry.label?.trim() || entry.name,
      cuts: entry.cuts ?? [],
      ...seasonOf(entry),
    }));
  return [...BUILT_IN_COMPETITIONS.map(merge), ...added];
}

// The catalog in use: set from SQLite at start and from each saved file.
let catalog: CompetitionInfo[] = BUILT_IN_COMPETITIONS;
let bySlug = new Map(catalog.map((info) => [info.slug, info]));
const listeners = new Set<() => void>();

/** Replaces the catalog with what the file says (see `toCatalog`). */
export function setCompetitionCatalog(entries: CatalogEntry[]): void {
  const next = toCatalog(entries);
  if (JSON.stringify(next) === JSON.stringify(catalog)) return;
  catalog = next;
  bySlug = new Map(catalog.map((info) => [info.slug, info]));
  listeners.forEach((listener) => listener());
}

export function subscribeCompetitions(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Every competition shown, in display order. */
export function listCompetitions(): CompetitionInfo[] {
  return catalog;
}

/** The catalog, kept up to date: re-renders when a new file changes it. */
export function useCompetitionList(): CompetitionInfo[] {
  return useSyncExternalStore(subscribeCompetitions, listCompetitions);
}

/** Every competition slug, in display order. */
export function competitionSlugs(): CompetitionSlug[] {
  return catalog.map((info) => info.slug);
}

export function isCompetitionSlug(value: unknown): value is CompetitionSlug {
  return typeof value === 'string' && bySlug.has(value);
}

export function getCompetition(slug: CompetitionSlug): CompetitionInfo {
  const info = bySlug.get(slug);
  if (!info) throw new Error(`Unknown competition: ${slug}`);
  return info;
}

/** Chip options for the competition filters. */
export function competitionOptions(): {
  value: CompetitionSlug;
  label: string;
}[] {
  return catalog.map(({ slug, label }) => ({ value: slug, label }));
}

export interface StandingsColumn {
  code: string;
  label: string;
  value: (standing: Standing) => number;
}

/** The standings columns of each sport, with the legend text. */
export const STANDINGS_COLUMNS: Record<Sport, StandingsColumn[]> = {
  volei: [
    { code: 'P', label: 'Pontos', value: (s) => s.points },
    { code: 'J', label: 'Jogos', value: (s) => s.matches },
    { code: 'V', label: 'Vitórias', value: (s) => s.wins },
    { code: 'D', label: 'Derrotas', value: (s) => s.losses },
    { code: 'SV', label: 'Sets vencidos', value: (s) => s.scoredFor },
    { code: 'SP', label: 'Sets perdidos', value: (s) => s.scoredAgainst },
  ],
  futebol: [
    { code: 'P', label: 'Pontos', value: (s) => s.points },
    { code: 'J', label: 'Jogos', value: (s) => s.matches },
    { code: 'V', label: 'Vitórias', value: (s) => s.wins },
    { code: 'E', label: 'Empates', value: (s) => s.draws },
    { code: 'D', label: 'Derrotas', value: (s) => s.losses },
    {
      code: 'SG',
      label: 'Saldo de gols',
      value: (s) => s.scoredFor - s.scoredAgainst,
    },
  ],
  'futebol-americano': [
    { code: 'V', label: 'Vitórias', value: (s) => s.wins },
    { code: 'D', label: 'Derrotas', value: (s) => s.losses },
    { code: 'E', label: 'Empates', value: (s) => s.draws },
    { code: 'PF', label: 'Pontos a favor', value: (s) => s.scoredFor },
    { code: 'PC', label: 'Pontos contra', value: (s) => s.scoredAgainst },
    {
      code: 'DIF',
      label: 'Diferença de pontos',
      value: (s) => s.scoredFor - s.scoredAgainst,
    },
  ],
  // Motorsport has drivers and teams, not clubs: RankingsList, from
  // `rankings`.
  automobilismo: [],
  // The league's own table: no draws, ranked by winning percentage. Season
  // points run into four digits, too wide for the columns, so only the
  // difference is shown.
  basquete: [
    { code: 'V', label: 'Vitórias', value: (s) => s.wins },
    { code: 'D', label: 'Derrotas', value: (s) => s.losses },
    {
      code: '%',
      label: 'Aproveitamento',
      value: (s) =>
        s.matches > 0 ? Math.round((100 * s.wins) / s.matches) : 0,
    },
    {
      code: 'DIF',
      label: 'Diferença de pontos',
      value: (s) => s.scoredFor - s.scoredAgainst,
    },
  ],
};

/** A column of the compact table: text to show, and its name for the legend. */
export interface StandingsTableColumn {
  code: string;
  label: string;
  text: (standing: Standing) => string;
  /** The column that orders the table: last, in bold. */
  strong?: boolean;
  /** Wider than a two-digit number ("7-1", "+14", "100%"). */
  wide?: boolean;
}

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));
const winPct = (s: Standing) =>
  s.matches > 0
    ? `${Math.round((100 * (s.wins + s.draws / 2)) / s.matches)}%`
    : '–';
const record = (s: Standing) =>
  s.draws > 0 ? `${s.wins}-${s.losses}-${s.draws}` : `${s.wins}-${s.losses}`;

/**
 * What the table shows of each sport: few columns, the one that ranks the
 * table last and in bold. Screen readers still get every column of
 * `STANDINGS_COLUMNS` in each row's label.
 */
export const STANDINGS_TABLE: Record<Sport, StandingsTableColumn[]> = {
  volei: [
    { code: 'J', label: 'jogos', text: (s) => String(s.matches) },
    { code: 'V-D', label: 'vitórias e derrotas', text: record, wide: true },
    {
      code: 'SETS',
      label: 'saldo de sets',
      text: (s) => signed(s.scoredFor - s.scoredAgainst),
      wide: true,
    },
    {
      code: 'PTS',
      label: 'pontos',
      text: (s) => String(s.points),
      strong: true,
    },
  ],
  futebol: [
    { code: 'J', label: 'jogos', text: (s) => String(s.matches) },
    { code: 'V', label: 'vitórias', text: (s) => String(s.wins) },
    {
      code: 'SG',
      label: 'saldo de gols',
      text: (s) => signed(s.scoredFor - s.scoredAgainst),
      wide: true,
    },
    {
      code: 'PTS',
      label: 'pontos',
      text: (s) => String(s.points),
      strong: true,
    },
  ],
  'futebol-americano': [
    {
      code: 'V-D',
      label: 'vitórias e derrotas (e empates)',
      text: record,
      wide: true,
    },
    {
      code: 'DIF',
      label: 'diferença de pontos',
      text: (s) => signed(s.scoredFor - s.scoredAgainst),
      wide: true,
    },
    {
      code: '%',
      label: 'aproveitamento',
      text: winPct,
      strong: true,
      wide: true,
    },
  ],
  automobilismo: [],
  basquete: [
    { code: 'V-D', label: 'vitórias e derrotas', text: record, wide: true },
    {
      code: 'DIF',
      label: 'diferença de pontos',
      text: (s) => signed(s.scoredFor - s.scoredAgainst),
      wide: true,
    },
    {
      code: '%',
      label: 'aproveitamento',
      text: winPct,
      strong: true,
      wide: true,
    },
  ],
};
