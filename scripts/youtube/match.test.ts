import type {
  CompetitionData,
  Match,
  Team,
} from '../../src/shared/api/snapshot';
import {
  applyStreams,
  keepStreamChannels,
  namesTeam,
  normalize,
  streamMatch,
  type Stream,
} from './match';

const team = (id: string, name: string): Team => ({
  id,
  name,
  code: name.slice(0, 3).toUpperCase(),
  badgeUrl: '',
});
const teams = [
  team('1', 'Atlético de Madrid'),
  team('2', 'Betis'),
  team('3', 'Internazionale'),
  team('4', 'Torino'),
  team('5', 'Deportivo La Coruña'),
  team('6', 'Racing Santander'),
  team('7', 'Real Madrid'),
  team('8', 'Athletic Bilbao'),
];
const byId = new Map(teams.map((t) => [t.id, t]));

const match = (
  id: string,
  home: string,
  away: string,
  startsAt: string,
): Match => ({
  id,
  competition: 'la-liga',
  homeTeamId: home,
  awayTeamId: away,
  startsAt,
  status: 'scheduled',
  homeScore: null,
  awayScore: null,
  setScores: [],
  channels: [],
  round: 15,
  roundLabel: '15ª rodada',
  venue: '',
  city: '',
});

const stream = (title: string, start: string, channel = 'CazéTV'): Stream => ({
  channel,
  title,
  startMs: Date.parse(start),
});

describe('YouTube broadcasts', () => {
  it('normalizes accents, ñ and punctuation', () => {
    expect(normalize('AO VIVO: DEPORTIVO A CORUÑA | LALIGA 26/27')).toBe(
      'ao vivo deportivo a coruna laliga 26 27',
    );
  });

  it('finds a team by its long words or an alias, as whole words', () => {
    const title = 'AO VIVO: ATLÉTICO DE MADRID X REAL BETIS | LALIGA 26/27';
    expect(namesTeam(title, byId.get('1')!)).toBe(true);
    expect(namesTeam(title, byId.get('2')!)).toBe(true);
    expect(
      namesTeam('ATHLETIC CLUB BILBAO X REAL MADRID', byId.get('8')!),
    ).toBe(true);
    expect(
      namesTeam(
        'INTER DE MILÃO X TORINO: AO VIVO, COM IMAGENS',
        byId.get('3')!,
      ),
    ).toBe(true);
    expect(
      namesTeam(
        'RACING SANTANDER X DEPORTIVO A CORUÑA: AO VIVO',
        byId.get('5')!,
      ),
    ).toBe(true);
    // "Inter" is not inside "Internacional".
    expect(namesTeam('INTERNACIONAL X GRÊMIO', byId.get('3')!)).toBe(false);
  });

  it('matches a broadcast that opens hours before kickoff, with both teams', () => {
    const games = [
      match('a', '1', '2', '2026-12-06T17:00:00-03:00'),
      match('b', '7', '8', '2026-12-06T12:15:00-03:00'),
    ];
    // CazéTV's pre-game opened 3 h before.
    const live = stream(
      'AO VIVO: ATLÉTICO DE MADRID X REAL BETIS | LALIGA 26/27 | 15ª RODADA',
      '2026-12-06T17:10:00Z',
    );
    expect(streamMatch(live, games, byId)?.id).toBe('a');
    // A day earlier: not this game.
    expect(
      streamMatch({ ...live, startMs: live.startMs - 86_400_000 }, games, byId),
    ).toBeNull();
    // Only one team named.
    expect(
      streamMatch(
        stream('AO VIVO: ATLÉTICO DE MADRID X SEVILLA', '2026-12-06T19:00:00Z'),
        games,
        byId,
      ),
    ).toBeNull();
  });

  it('leaves replays and highlights out', () => {
    const games = [match('a', '1', '2', '2026-12-06T17:00:00-03:00')];
    for (const title of [
      'REPRISE: ATLÉTICO DE MADRID X REAL BETIS',
      'MELHORES MOMENTOS: ATLÉTICO DE MADRID 2 X 0 REAL BETIS',
      'COMPACTO: ATLÉTICO DE MADRID 2 X 0 REAL BETIS',
    ]) {
      expect(
        streamMatch(stream(title, '2026-12-06T20:00:00Z'), games, byId),
      ).toBeNull();
    }
  });

  it('adds the channel once, after the source’s, and keeps earlier finds', () => {
    const game = {
      ...match('a', '1', '2', '2026-12-06T17:00:00-03:00'),
      channels: ['ESPN'],
    };
    const competition: CompetitionData = {
      slug: 'la-liga',
      sport: 'futebol',
      name: 'La Liga',
      season: '2026',
      teams,
      matches: [game],
      standings: [],
    };
    const live = stream(
      'ATLÉTICO DE MADRID x REAL BETIS: AO VIVO, COM IMAGENS E EXCLUSIVO | LALIGA',
      '2026-12-06T19:45:00Z',
      'SportyNet',
    );
    expect(applyStreams([competition], [live, live])).toBe(1);
    expect(game.channels).toEqual(['ESPN', 'SportyNet']);

    const fresh = { ...game, channels: [] };
    keepStreamChannels(
      [{ ...competition, matches: [fresh] }],
      [competition],
      ['CazéTV', 'SportyNet'],
    );
    expect(fresh.channels).toEqual(['SportyNet']);
  });
});
