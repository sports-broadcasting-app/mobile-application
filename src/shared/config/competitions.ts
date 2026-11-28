import { CompetitionSlug, Sport, Standing } from '@/shared/api/snapshot';

export interface CompetitionInfo {
  slug: CompetitionSlug;
  sport: Sport;
  /** Full name, for titles. */
  name: string;
  /** Short name, for filter chips and match cards. */
  label: string;
}

/** Every competition the app knows, in display order. */
export const COMPETITIONS: CompetitionInfo[] = [
  {
    slug: 'masculina',
    sport: 'volei',
    name: 'Superliga Masculina',
    label: 'Superliga M',
  },
  {
    slug: 'feminina',
    sport: 'volei',
    name: 'Superliga Feminina',
    label: 'Superliga F',
  },
  {
    slug: 'serie-a',
    sport: 'futebol',
    name: 'Brasileirão Série A',
    label: 'Brasileirão',
  },
  {
    slug: 'nfl',
    sport: 'futebol-americano',
    name: 'NFL',
    label: 'NFL',
  },
  {
    slug: 'nba',
    sport: 'basquete',
    name: 'NBA',
    label: 'NBA',
  },
  {
    slug: 'f1',
    sport: 'automobilismo',
    name: 'Fórmula 1',
    label: 'F1',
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

/** Sport names, in the order the pickers group them. Icons: SportIcon. */
export const SPORTS: SportInfo[] = [
  { sport: 'automobilismo', name: 'Automobilismo', listsCompetitions: true },
  { sport: 'basquete', name: 'Basquete', listsCompetitions: false },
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

/** First in display order: the pick before any is made. */
export const DEFAULT_COMPETITION: CompetitionSlug = 'masculina';

export const ALL_COMPETITIONS: CompetitionSlug[] = COMPETITIONS.map(
  (info) => info.slug,
);

const BY_SLUG = new Map(COMPETITIONS.map((info) => [info.slug, info]));

export function isCompetitionSlug(value: unknown): value is CompetitionSlug {
  return COMPETITIONS.some((info) => info.slug === value);
}

export function getCompetition(slug: CompetitionSlug): CompetitionInfo {
  const info = BY_SLUG.get(slug);
  if (!info) throw new Error(`Unknown competition: ${slug}`);
  return info;
}

/** Chip options for the competition filters. */
export const COMPETITION_OPTIONS = COMPETITIONS.map(({ slug, label }) => ({
  value: slug,
  label,
}));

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
  // Formula 1 has no standings source yet (see CLAUDE.md): no table.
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

/**
 * A line across the table after a position (inside each group): who goes to
 * the playoffs, who goes down. Only rules that hold every season.
 */
export interface StandingsCut {
  after: number;
  label: string;
  /** The line marks those below it (relegation), not those above. */
  below?: boolean;
}

export const STANDINGS_CUTS: Record<CompetitionSlug, StandingsCut[]> = {
  // 12 teams; the top 8 play the quarterfinals.
  masculina: [{ after: 8, label: 'Playoffs' }],
  feminina: [{ after: 8, label: 'Playoffs' }],
  // 20 teams; the last 4 go down.
  'serie-a': [{ after: 16, label: 'Rebaixamento', below: true }],
  // Per conference: 1–6 straight to the playoffs, 7–10 in the play-in.
  nba: [
    { after: 6, label: 'Playoffs' },
    { after: 10, label: 'Play-in' },
  ],
  // Divisions: the playoff picture is per conference, not shown here.
  nfl: [],
  f1: [],
};
