import type { CompetitionSlug, Team } from '@/shared/api/snapshot';
import type { CompetitionStarts } from '@/shared/api/database';
import { getCompetition } from '@/shared/config/competitions';
import { formatDay } from '@/shared/lib/date';

/**
 * The league whose clubs people know: an offered competition shows its
 * clubs that also play it (the Carioca's Flamengo, Fluminense and Vasco),
 * so it is recognized before it is read.
 */
export const REFERENCE_LEAGUE: CompetitionSlug = 'serie-a';

/**
 * The twelve big traditional clubs, by ge team id: the ones anyone knows,
 * shown even out of the reference league (Internacional in 2027).
 * Before a season the reference table is all zeros (in name order), so it
 * cannot say that Palmeiras is better known than Mirassol.
 */
const BIG_CLUBS: ReadonlySet<string> = new Set([
  '262', // Flamengo
  '266', // Fluminense
  '267', // Vasco
  '263', // Botafogo
  '264', // Corinthians
  '275', // Palmeiras
  '276', // São Paulo
  '277', // Santos
  '282', // Atlético-MG
  '283', // Cruzeiro
  '284', // Grêmio
  '285', // Internacional
]);

/** Clubs shown on an offered competition; the rest are counted. */
export const OFFER_CLUBS = 3;

/** The state of each state championship, as fans write it. */
const REGIONS: Partial<Record<CompetitionSlug, string>> = {
  carioca: 'RJ',
  paulista: 'SP',
  mineiro: 'MG',
  gaucho: 'RS',
  paranaense: 'PR',
};

/** One offered competition, as the offer screen shows it. */
export interface OfferChoice {
  slug: CompetitionSlug;
  /** Short name ("Carioca"). */
  label: string;
  /** "RJ", or null for a competition this build has no state for. */
  region: string | null;
  /** "Começa qua, 13/01", "Próximo jogo …" or that the dates are not out. */
  start: string;
  /** Known clubs: the favorite, the big ones, then by the reference table. */
  clubs: Team[];
  /** Known clubs left out of `clubs`. */
  moreClubs: number;
  /** The user's favorite club when it plays this competition. */
  favorite: Team | null;
}

/** "Começa sáb, 03/01", or the next game once it has begun. */
export function startText(
  starts: CompetitionStarts | undefined,
  todayMs: number,
): string | null {
  if (!starts?.next) return null;
  const day = formatDay(new Date(starts.next));
  return starts.first >= todayMs ? `Começa ${day}` : `Próximo jogo ${day}`;
}

/**
 * The offered competitions, the favorite's first, then the ones that start
 * sooner: the order a fan looks for them in.
 */
export function buildOfferChoices({
  competitions,
  teamsOf,
  known,
  favoriteIds,
  starts,
  todayMs,
}: {
  competitions: CompetitionSlug[];
  teamsOf: Partial<Record<CompetitionSlug, Team[]>>;
  /**
   * The clubs of `REFERENCE_LEAGUE` by id, to their place in its table: the
   * top clubs are the ones people know first (Palmeiras before Mirassol).
   */
  known: ReadonlyMap<string, number>;
  favoriteIds: ReadonlySet<string>;
  starts: Partial<Record<CompetitionSlug, CompetitionStarts>>;
  todayMs: number;
}): OfferChoice[] {
  const choices = competitions.map((slug) => {
    const teams = teamsOf[slug] ?? [];
    const favorite = teams.find((team) => favoriteIds.has(team.id)) ?? null;
    const shown = teams
      .filter(
        (team) =>
          known.has(team.id) || BIG_CLUBS.has(team.id) || team === favorite,
      )
      .sort(
        (a, b) =>
          Number(b === favorite) - Number(a === favorite) ||
          Number(BIG_CLUBS.has(b.id)) - Number(BIG_CLUBS.has(a.id)) ||
          (known.get(a.id) ?? Infinity) - (known.get(b.id) ?? Infinity) ||
          a.name.localeCompare(b.name),
      );
    return {
      slug,
      label: getCompetition(slug).label,
      region: REGIONS[slug] ?? null,
      start:
        startText(starts[slug], todayMs) ??
        (starts[slug] ? 'Sem jogos pela frente' : 'Datas ainda não saíram'),
      clubs: shown.slice(0, OFFER_CLUBS),
      moreClubs: Math.max(0, shown.length - OFFER_CLUBS),
      favorite,
      firstMs: starts[slug]?.first ?? Infinity,
    };
  });
  return choices
    .sort(
      (a, b) =>
        Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)) ||
        a.firstMs - b.firstMs ||
        a.label.localeCompare(b.label),
    )
    .map(({ firstMs: _firstMs, ...choice }) => choice);
}

/** What the main button does: "Acompanhar o Carioca", "Acompanhar 2". */
export function followLabel(picked: OfferChoice[]): string {
  const [only] = picked;
  if (picked.length === 1 && only) return `Acompanhar o ${only.label}`;
  return `Acompanhar ${picked.length}`;
}
