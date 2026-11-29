import type {
  CompetitionData,
  RaceSession,
} from '../../src/shared/api/snapshot';
import type { SourceIO } from '../source';
import { assertValidCompetition } from '../validate';
import {
  addGeStandings,
  findStandingsArticle,
  findTables,
  parseTable,
  shouldAskStandings,
} from './geStandings';
import { MOTOR_SERIES, type MotorSeries } from './series';

const F1: MotorSeries = MOTOR_SERIES[0]!;
const ARTICLE =
  'https://ge.globo.com/motor/formula-1/noticia/2026/03/08/f1-2026-tabela-de-classificacao-do-campeonato-atualizada.ghtml';

const seriesPage = `<a href="https://ge.globo.com/motor/formula-1/noticia/2025/03/02/f1-2025-tabela-de-classificacao.ghtml">2025</a>
<a href="${ARTICLE}" class="feed-post-link">Classificação</a>`;

const articlePage = `<p>Veja a classificação</p>
<div class="flourish-embed flourish-embed--visualization" data-src="visualisation/27936407" data-width="100%"></div>
<div class="flourish-embed flourish-embed--visualization" data-src="visualisation/27936499" data-width="100%"></div>`;

/** An embed as Flourish serves it: rows as text, the date as `new Date(ms)`. */
function embed(sheet: string, rows: object[], updated = 1795327561595): string {
  return `<script>
				_Flourish_data_column_names = {"${sheet}":{"name":"Piloto"}},
				_Flourish_data_timestamps = {"${sheet}":{"last_updated":new Date(${updated})}},
				_Flourish_data = ${JSON.stringify({ [sheet]: rows })},
				_Flourish_data_extra = {};
</script>`;
}

const DRIVERS = [
  ['Kimi Antonelli', 'Mercedes', '402', 'ITA'],
  ['Max Verstappen', 'Red Bull / Ford', '371', 'HOL'],
  ['Lewis Hamilton', 'Ferrari', '310', 'GBR'],
  ['George Russell', 'Mercedes', '264', 'GBR'],
  ['Charles Leclerc', 'Ferrari', '207', 'MON'],
  ['Gabriel Bortoleto', 'Audi', '12,5', 'BRA'],
].map(([name, equipe, points, contry], i) => ({
  contry,
  equipe,
  name,
  ordem: String(i + 1),
  photo: 'https://media.formula1.com/x.webp',
  points,
  posicao: String(i + 1),
}));

const TEAMS = [
  'Mercedes',
  'Ferrari',
  'Red Bull / Ford',
  'McLaren / Mercedes',
  'Audi',
].map((name, i) => ({
  logotipo: 'https://s3.glbimg.com/x.jpg',
  name,
  ordem: String(i + 1),
  points: String(700 - i * 100),
  posicao: String(i + 1),
}));

/** Pages in memory by fixture name, like the collector's saved pages. */
function memoryIO(files: Record<string, string>, offline = true): SourceIO {
  return {
    offline,
    get: async (_url, fixture) => {
      const body = files[fixture];
      if (body === undefined) throw new Error(`missing ${fixture}`);
      return body;
    },
    find: async (_url, fixture) => files[fixture] ?? null,
    post: async () => null,
  };
}

const PAGES = {
  'f1-classificacao.html': seriesPage,
  'f1-classificacao-artigo.html': articlePage,
  'f1-classificacao-27936407.html': embed('pilotos', DRIVERS),
  'f1-classificacao-27936499.html': embed('construtores', TEAMS, 1795327636651),
};

const session = (over: Partial<RaceSession>): RaceSession => ({
  id: '1',
  competition: 'f1',
  grandPrixId: 'gp-do-catar-2026',
  grandPrix: 'GP do Catar',
  name: 'Corrida',
  kind: 'race',
  startsAt: '2026-11-29T13:00:00-03:00',
  status: 'scheduled',
  channels: [],
  circuit: null,
  ...over,
});

const series = (over: Partial<CompetitionData> = {}): CompetitionData => ({
  slug: 'f1',
  sport: 'automobilismo',
  name: 'Fórmula 1',
  label: 'F1',
  season: '2026',
  teams: [],
  matches: [],
  standings: [],
  sessions: [session({})],
  ...over,
});

const NOW = Date.parse('2026-11-29T20:00:00-03:00');

describe('ge F1 standings', () => {
  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('finds this season’s article and its tables', () => {
    expect(findStandingsArticle(seriesPage, '2026')).toBe(ARTICLE);
    expect(findStandingsArticle('<p>nada</p>', '2026')).toBeNull();
    expect(findTables(articlePage)).toEqual(['27936407', '27936499']);
  });

  it('reads a drivers table: position, name, team and points only', () => {
    const table = parseTable(embed('pilotos', DRIVERS));
    expect(table.id).toBe('pilotos');
    expect(table.title).toBe('Pilotos');
    expect(table.rows[0]).toEqual({
      position: 1,
      name: 'Kimi Antonelli',
      team: 'Mercedes',
      points: 402,
    });
    // Half points come with a comma.
    expect(table.rows.at(-1)?.points).toBe(12.5);
    expect(table.updatedAt).toBe('2026-11-22T06:06:01.595Z');
  });

  it('reads the constructors as the teams table', () => {
    const table = parseTable(embed('construtores', TEAMS));
    expect(table).toMatchObject({ id: 'equipes', title: 'Equipes' });
    expect(table.rows[0]).toEqual({
      position: 1,
      name: 'Mercedes',
      team: null,
      points: 700,
    });
  });

  it('refuses a table that does not look like standings', () => {
    expect(() => parseTable('<script></script>')).toThrow('not found');
    expect(() => parseTable(embed('calendario', DRIVERS))).toThrow(
      'unknown sheets',
    );
    expect(() => parseTable(embed('pilotos', DRIVERS.slice(0, 2)))).toThrow(
      'only 2 rows',
    );
  });

  it('fills the series with drivers then teams, valid to publish', async () => {
    const f1 = series();
    const line = await addGeStandings(F1, f1, undefined, {
      io: memoryIO(PAGES),
      live: false,
      now: NOW,
    });
    expect(line).toContain('6 drivers, 5 teams');
    expect(f1.rankings?.map((r) => r.id)).toEqual(['pilotos', 'equipes']);
    expect(f1.sourceChecks?.['ge-standings']).toBe(new Date(NOW).toISOString());
    expect(() => assertValidCompetition(f1)).not.toThrow();
  });

  it('keeps the published tables when ge fails, with a warning', async () => {
    const published = series({
      rankings: [{ id: 'pilotos', title: 'Pilotos', rows: [] }],
    });
    const f1 = series();
    const line = await addGeStandings(F1, f1, published, {
      io: memoryIO({ 'f1-classificacao.html': seriesPage }),
      live: false,
      now: NOW,
    });
    expect(line).toMatch(/^::warning title=F1 standings kept::/);
    expect(f1.rankings).toEqual(published.rankings);
  });

  it('asks in full runs, and in live runs only after a race, once an hour', () => {
    const raceDone = series();
    expect(shouldAskStandings(raceDone, undefined, false, NOW)).toBe(true);
    // 7 h after the race start, never asked: asks.
    expect(shouldAskStandings(raceDone, undefined, true, NOW)).toBe(true);
    // Asked 20 min ago: waits.
    const asked = series({
      sourceChecks: {
        'ge-standings': new Date(NOW - 20 * 60_000).toISOString(),
      },
    });
    expect(shouldAskStandings(raceDone, asked, true, NOW)).toBe(false);
    // Only practice around: a live run leaves the table alone.
    const practice = series({ sessions: [session({ kind: 'practice' })] });
    expect(shouldAskStandings(practice, undefined, true, NOW)).toBe(false);
  });

  it('keeps the published tables in a live run that does not ask', async () => {
    const published = series({
      rankings: [{ id: 'pilotos', title: 'Pilotos', rows: [] }],
    });
    const f1 = series({ sessions: [session({ kind: 'practice' })] });
    const line = await addGeStandings(F1, f1, published, {
      io: memoryIO({}, false),
      live: true,
      now: NOW,
    });
    expect(line).toBe('F1 standings: kept');
    expect(f1.rankings).toEqual(published.rankings);
  });
});
