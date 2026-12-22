import type {
  CompetitionSlug,
  KnockoutTie,
  Match,
  MatchStatus,
  Team,
  TieSide,
} from '../../src/shared/api/snapshot';
import {
  asObject,
  objectsOf,
  parseJson,
  readBalanced,
  toNumber,
  toText,
  type JsonObject,
} from '../../src/shared/lib/json.ts';
import { toInstant } from '../football/parseGe.ts';
import { CUP_MATCH_LENGTH_MS, knockoutLabel } from './parseMultisportCup.ts';

/**
 * A cup on the older ge table service (the Copa do Brasil): the championship
 * page names the table and its phases; each phase's `classificacao` lists
 * the ties ("chaves") with their games, or the source's words for who will
 * play ("Sorteio", "Venc. Semifinal 1 ou 2") until the draw.
 */

export interface TableCupPage {
  tableId: string;
  editionName: string;
  phases: { slug: string; name: string; current: boolean }[];
}

/** The table id, the edition and the phases of a championship page. */
export function parseTableCupPage(html: string): TableCupPage {
  const tableId = html.match(/tUUID:\s*"([0-9a-f-]+)"/)?.[1];
  const editionName = html.match(/"edicao":\{[^}]*?"nome":"([^"]+)"/)?.[1];
  const key = '"fases_navegacao":';
  const at = html.indexOf(key);
  const raw = at === -1 ? null : readBalanced(html, at + key.length);
  if (!tableId || !raw) {
    throw new Error('Cup page changed: table ids not found');
  }
  const phases = objectsOf(parseJson(raw)).flatMap((phase) => {
    const slug = toText(phase.slug);
    const name = toText(phase.nome)?.trim();
    return slug && name ? [{ slug, name, current: phase.atual === true }] : [];
  });
  if (phases.length === 0) throw new Error('Cup page changed: no phase');
  return {
    tableId,
    editionName: editionName ? JSON.parse(`"${editionName}"`) : '',
    phases,
  };
}

/** A game of the table service with the page that lists its broadcasters. */
export interface TableCupMatch {
  match: Match;
  pageUrl: string | null;
}

export interface TableCupPhase {
  legs: number;
  ties: KnockoutTie[];
  matches: TableCupMatch[];
  teams: Team[];
}

function toTeam(raw: JsonObject): Team | null {
  const id = toNumber(raw.id);
  const name = toText(raw.nome_popular);
  if (id === null || !name) return null;
  return {
    id: String(id),
    name,
    code: toText(raw.sigla) ?? name.slice(0, 3).toUpperCase(),
    badgeUrl: toText(raw.escudo),
  };
}

function toSide(raw: JsonObject): TieSide {
  const team = toTeam(raw);
  if (team) return { teamId: team.id, label: null };
  return { teamId: null, label: toText(raw.label)?.trim() || null };
}

function toStatus(raw: JsonObject, startsAt: string, now: number): MatchStatus {
  const started = raw.jogo_ja_comecou === true;
  if (!started) return 'scheduled';
  return Date.parse(startsAt) + CUP_MATCH_LENGTH_MS < now ? 'finished' : 'live';
}

/** One phase's ties and games, from `…/fase/<slug>/classificacao/`. */
export function parseTableCupPhase(
  json: string,
  competition: CompetitionSlug,
  phase: { slug: string; name: string },
  now: number,
): TableCupPhase {
  const body = asObject(parseJson(json));
  const sections = objectsOf(body.secao);
  if (!Array.isArray(body.secao)) {
    throw new Error(`${phase.name}: no ties in the answer`);
  }
  const legs = Math.max(1, toNumber(body.max_jogos_chaves) ?? 1);
  const ties: KnockoutTie[] = [];
  const matches: TableCupMatch[] = [];
  const teams = new Map<string, Team>();

  for (const section of sections) {
    for (const tie of objectsOf(section.chave)) {
      const tieId = toNumber(tie.id);
      const games = objectsOf(tie.jogos);
      const [first] = games;
      if (tieId === null || !first) continue;
      const sides = asObject(first.equipes);
      const matchIds: string[] = [];
      games.forEach((game, index) => {
        const equipes = asObject(game.equipes);
        const home = toTeam(asObject(equipes.mandante));
        const away = toTeam(asObject(equipes.visitante));
        if (home) teams.set(home.id, home);
        if (away) teams.set(away.id, away);
        const id = toNumber(game.id);
        const day = toText(game.data_realizacao);
        const hour = toText(game.hora_realizacao);
        const startsAt = day && hour ? toInstant(`${day}T${hour}`) : null;
        if (id === null || !home || !away || !startsAt) return;
        const status = toStatus(game, startsAt, now);
        const started = status !== 'scheduled';
        const homePens = toNumber(game.placar_penaltis_mandante);
        const awayPens = toNumber(game.placar_penaltis_visitante);
        matches.push({
          pageUrl: toText(asObject(game.transmissao).url),
          match: {
            id: String(id),
            competition,
            startsAt,
            round: null,
            roundLabel: knockoutLabel(phase.name, legs, index + 1),
            homeTeamId: home.id,
            awayTeamId: away.id,
            status,
            homeScore: started ? toNumber(game.placar_oficial_mandante) : null,
            awayScore: started ? toNumber(game.placar_oficial_visitante) : null,
            setScores: [],
            channels: [],
            venue: toText(asObject(game.sede).nome_popular) || null,
            city: null,
            phase: phase.slug,
            ...(started && homePens !== null && awayPens !== null
              ? { penalties: { home: homePens, away: awayPens } }
              : {}),
          },
        });
        matchIds.push(String(id));
      });
      ties.push({
        id: String(tieId),
        name: toText(tie.nome)?.trim() || phase.name,
        home: toSide(asObject(sides.mandante)),
        away: toSide(asObject(sides.visitante)),
        matchIds,
        winnerTeamId: null,
      });
    }
  }
  return { legs, ties, matches, teams: [...teams.values()] };
}
