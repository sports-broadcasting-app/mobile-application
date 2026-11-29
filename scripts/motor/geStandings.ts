import type {
  CompetitionData,
  Ranking,
  RankingRow,
} from '../../src/shared/api/snapshot';
import {
  objectsOf,
  parseJson,
  readBalanced,
} from '../../src/shared/lib/json.ts';
import type { SourceIO } from '../source.ts';
import type { MotorSeries } from './series.ts';

/**
 * Formula 1 drivers' and constructors' standings from ge. ge has no table
 * service for motorsport: its standings are an article ("F1 2026: tabela de
 * classificação do campeonato atualizada") with two Flourish tables the
 * newsroom updates by hand after each race. The series page links the
 * article, the article names the tables (`data-src="visualisation/<id>"`),
 * and each table's embed carries its rows (`_Flourish_data`) and when they
 * last changed (`_Flourish_data_timestamps`). Only position, name, team and
 * points are copied (no photos, flags or logos).
 */

const EMBED_URL = (id: string) =>
  `https://flo.uri.sh/visualisation/${id}/embed`;

/** A table with fewer rows than this is a broken answer, not a season. */
const MIN_ROWS = 5;
/** A live run asks again at most this often, after a race or sprint. */
const ASK_AGAIN_MS = 60 * 60 * 1000;
/** Race and sprint sessions this recent make a live run ask. */
const AFTER_RACE_MS = 12 * 60 * 60 * 1000;
const CHECK_KEY = 'ge-standings';

/** The standings article of `season` linked from the series page, or null. */
export function findStandingsArticle(
  html: string,
  season: string,
): string | null {
  const links = [
    ...html.matchAll(
      /href="(https:\/\/ge\.globo\.com\/motor\/formula-1\/noticia\/[^"]*tabela-de-classificacao[^"]*\.ghtml)"/g,
    ),
  ].map((match) => match[1] ?? '');
  return links.find((link) => link.includes(`-${season}-`)) ?? links[0] ?? null;
}

/** The Flourish tables embedded in the article, in page order. */
export function findTables(html: string): string[] {
  const ids = [...html.matchAll(/data-src="visualisation\/(\d+)"/g)].map(
    (match) => match[1] ?? '',
  );
  return [...new Set(ids)].filter(Boolean);
}

/** The JSON value assigned to `name` in an embed's script, or null. */
function readAssigned(html: string, name: string): unknown {
  const index = html.indexOf(`${name} = `);
  if (index === -1) return null;
  // Dates are written as `new Date(ms)`: made plain numbers first.
  const raw = readBalanced(html, index + name.length + 3);
  if (!raw) return null;
  try {
    return parseJson(raw.replace(/new Date\((\d+)\)/g, '$1'));
  } catch {
    return null;
  }
}

/** A number written as text by Flourish ("666", "12,5"), or null. */
const toNumberText = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return null;
  const number = Number(value.trim().replace(',', '.'));
  return Number.isFinite(number) ? number : null;
};

const toName = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

/**
 * The table of one embed: drivers (sheet `pilotos`) or constructors (sheet
 * `construtores`), sorted by position. Throws when it is not one of them
 * or does not read as a standings table.
 */
export function parseTable(html: string): Ranking {
  const data = readAssigned(html, '_Flourish_data');
  const stamps = readAssigned(html, '_Flourish_data_timestamps');
  if (!data || typeof data !== 'object') {
    throw new Error('ge standings: table data not found');
  }
  const sheets = Object.entries(data);
  const [entry] = sheets.filter(
    ([sheet]) => sheet === 'pilotos' || sheet === 'construtores',
  );
  if (!entry) {
    throw new Error(
      `ge standings: unknown sheets ${sheets.map(([sheet]) => sheet).join(', ')}`,
    );
  }
  const [sheet, raw] = entry;
  const drivers = sheet === 'pilotos';

  const rows: RankingRow[] = [];
  for (const row of objectsOf(raw)) {
    const position = toNumberText(row.posicao);
    const points = toNumberText(row.points);
    const name = toName(row.name);
    if (position === null || points === null || !name) continue;
    rows.push({
      position,
      name,
      team: drivers ? toName(row.equipe) || null : null,
      points,
    });
  }
  rows.sort((a, b) => a.position - b.position || b.points - a.points);
  if (rows.length < MIN_ROWS) {
    throw new Error(`ge standings: only ${rows.length} rows in ${sheet}`);
  }

  const stamp =
    stamps && typeof stamps === 'object'
      ? Object.values(stamps).map((value) =>
          value && typeof value === 'object' && 'last_updated' in value
            ? toNumberText(value.last_updated)
            : null,
        )[0]
      : null;
  return {
    id: drivers ? 'pilotos' : 'equipes',
    title: drivers ? 'Pilotos' : 'Equipes',
    rows,
    ...(stamp ? { updatedAt: new Date(stamp).toISOString() } : {}),
  };
}

/**
 * Whether this run reads the standings: every full run, and live runs
 * (around sessions) once a race or sprint has run in the last 12 h, at most
 * once an hour, so the table follows ge's update after the race.
 */
export function shouldAskStandings(
  series: CompetitionData,
  previous: CompetitionData | undefined,
  live: boolean,
  now: number,
): boolean {
  if (!live) return true;
  const lastAsked = Date.parse(previous?.sourceChecks?.[CHECK_KEY] ?? '');
  if (now - lastAsked < ASK_AGAIN_MS) return false;
  return (series.sessions ?? []).some((session) => {
    const since = now - Date.parse(session.startsAt);
    return (
      (session.kind === 'race' || session.kind === 'sprint') &&
      since > 0 &&
      since < AFTER_RACE_MS
    );
  });
}

/**
 * Fills `series.rankings` from ge (drivers first, then constructors). Not
 * asked, or ge failing, keeps the published tables; it never fails the
 * series, whose calendar matters more. Returns a line for the run log.
 */
export async function addGeStandings(
  config: MotorSeries,
  series: CompetitionData,
  previous: CompetitionData | undefined,
  { io, live, now }: { io: SourceIO; live: boolean; now: number },
): Promise<string> {
  const kept = previous?.rankings;
  const keep = () => {
    if (kept && kept.length > 0) series.rankings = kept;
  };
  const checks = { ...previous?.sourceChecks };
  if (!config.standingsPage) return `${config.label} standings: no source`;
  if (!io.offline && !shouldAskStandings(series, previous, live, now)) {
    keep();
    if (Object.keys(checks).length > 0) series.sourceChecks = checks;
    return `${config.label} standings: kept`;
  }
  try {
    const page = await io.find(
      config.standingsPage,
      `${config.slug}-classificacao.html`,
    );
    const articleUrl = page && findStandingsArticle(page, series.season);
    if (!articleUrl) throw new Error('standings article not linked');
    const article = await io.get(
      articleUrl,
      `${config.slug}-classificacao-artigo.html`,
    );
    const tables: Ranking[] = [];
    for (const id of findTables(article)) {
      const embed = await io.get(
        EMBED_URL(id),
        `${config.slug}-classificacao-${id}.html`,
      );
      tables.push(parseTable(embed));
    }
    const drivers = tables.find((table) => table.id === 'pilotos');
    const teams = tables.find((table) => table.id === 'equipes');
    if (!drivers || !teams) {
      throw new Error(`found ${tables.map((t) => t.id).join(', ') || 'none'}`);
    }
    series.rankings = [drivers, teams];
    series.sourceChecks = {
      ...checks,
      [CHECK_KEY]: new Date(now).toISOString(),
    };
    return `${config.label} standings: ${drivers.rows.length} drivers, ${teams.rows.length} teams (ge, ${drivers.updatedAt ?? 'no date'})`;
  } catch (error) {
    keep();
    if (Object.keys(checks).length > 0) series.sourceChecks = checks;
    const reason = error instanceof Error ? error.message : String(error);
    return `::warning title=${config.label} standings kept::${reason}`;
  }
}
