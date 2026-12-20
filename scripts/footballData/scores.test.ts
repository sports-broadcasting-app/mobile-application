import {
  addFootballDataScores,
  clubMatch,
  findFootballDataGame,
  footballDataUrl,
  parseFootballData,
} from './scores';

import type {
  CompetitionData,
  Match,
  Team,
} from '../../src/shared/api/snapshot';

const NOW = Date.parse('2026-12-20T13:52:00-03:00');

const fdTeam = (name: string, shortName: string, tla: string) => ({
  id: 1,
  name,
  shortName,
  tla,
  crest: '',
});

// The shape football-data.org answered on 2026-12-20 (free plan).
const fdMatch = (over: {
  id: number;
  code?: string;
  utcDate: string;
  status: string;
  home: ReturnType<typeof fdTeam>;
  away: ReturnType<typeof fdTeam>;
  score: [number | null, number | null];
}) => ({
  id: over.id,
  utcDate: over.utcDate,
  status: over.status,
  competition: { id: 2014, name: 'x', code: over.code ?? 'PD', type: 'LEAGUE' },
  homeTeam: over.home,
  awayTeam: over.away,
  score: {
    winner: null,
    duration: 'REGULAR',
    fullTime: { home: over.score[0], away: over.score[1] },
    halfTime: { home: null, away: null },
  },
});

const celta = fdTeam('RC Celta de Vigo', 'Celta', 'CEL');
const atleti = fdTeam('Club Atlético de Madrid', 'Atleti', 'ATL');
const getafe = fdTeam('Getafe CF', 'Getafe', 'GET');
const levante = fdTeam('Levante UD', 'Levante', 'LEV');

const answer = JSON.stringify({
  filters: { permission: 'TIER_ONE' },
  matches: [
    fdMatch({
      id: 564794,
      utcDate: '2026-12-20T15:15:00Z',
      status: 'IN_PLAY',
      home: celta,
      away: atleti,
      score: [0, 1],
    }),
    fdMatch({
      id: 564790,
      utcDate: '2026-12-20T17:30:00Z',
      status: 'TIMED',
      home: getafe,
      away: levante,
      score: [null, null],
    }),
  ],
});

const team = (id: string, name: string, code: string): Team => ({
  id,
  name,
  code,
  badgeUrl: null,
});

const match = (over: Partial<Match>): Match => ({
  id: '353839',
  competition: 'la-liga',
  startsAt: '2026-12-20T12:15:00-03:00',
  round: 16,
  roundLabel: '16ª rodada',
  homeTeamId: '1',
  awayTeamId: '2',
  status: 'live',
  homeScore: null,
  awayScore: null,
  setScores: [],
  channels: [],
  venue: null,
  city: null,
  ...over,
});

const competition = (matches: Match[]): CompetitionData => ({
  slug: 'la-liga',
  sport: 'futebol',
  name: 'La Liga',
  label: 'La Liga',
  season: '2026/27',
  teams: [
    team('1', 'Celta', 'CEL'),
    team('2', 'Atlético de Madrid', 'ATM'),
    team('3', 'Getafe', 'GET'),
    team('4', 'Levante', 'LEV'),
  ],
  matches,
  standings: [],
});

describe('parseFootballData', () => {
  it('reads id, league, kickoff, status, clubs and the running score', () => {
    const [live, later] = parseFootballData(answer);
    expect(live).toEqual({
      id: 564794,
      code: 'PD',
      startMs: Date.parse('2026-12-20T15:15:00Z'),
      status: 'live',
      home: ['RC Celta de Vigo', 'Celta', 'CEL'],
      away: ['Club Atlético de Madrid', 'Atleti', 'ATL'],
      homeScore: 0,
      awayScore: 1,
    });
    expect(later?.status).toBe('scheduled');
  });

  it('throws on an API error message', () => {
    expect(() =>
      parseFootballData(
        '{"message":"Your API token is invalid.","errorCode":400}',
      ),
    ).toThrow('Your API token is invalid.');
  });
});

describe('clubMatch', () => {
  it('agrees on shared words and codes, more for more', () => {
    const united = ['Manchester United FC', 'Man United', 'MUN'];
    const city = ['Manchester City FC', 'Man City', 'MCI'];
    const ours = { name: 'Manchester United', code: 'MUN' };
    expect(clubMatch(ours, united)).toBeGreaterThan(clubMatch(ours, city));
    // ge writes some clubs in Portuguese.
    expect(
      clubMatch({ name: 'Bayern de Munique', code: 'BAY' }, [
        'FC Bayern München',
        'Bayern',
        'FCB',
      ]),
    ).toBeGreaterThan(0);
    expect(
      clubMatch({ name: 'Milan', code: 'MIL' }, [
        'FC Internazionale Milano',
        'Inter',
        'INT',
      ]),
    ).toBe(0);
  });
});

describe('findFootballDataGame', () => {
  it('needs the league, a close kickoff and both clubs', () => {
    const games = parseFootballData(answer);
    const [celtaHome, atletico] = competition([]).teams;
    const live = match({});
    expect(
      findFootballDataGame(live, celtaHome!, atletico!, 'PD', games)?.id,
    ).toBe(564794);
    expect(
      findFootballDataGame(live, celtaHome!, atletico!, 'PL', games),
    ).toBeNull();
    expect(
      findFootballDataGame(
        match({ startsAt: '2026-12-21T12:15:00-03:00' }),
        celtaHome!,
        atletico!,
        'PD',
        games,
      ),
    ).toBeNull();
  });
});

describe('addFootballDataScores', () => {
  it('links the games and scores the ones ge left without a score', () => {
    const live = match({});
    const later = match({
      id: '353842',
      homeTeamId: '3',
      awayTeamId: '4',
      startsAt: '2026-12-20T14:30:00-03:00',
      status: 'scheduled',
    });
    const ids = new Map<string, number>();
    const line = addFootballDataScores(
      competition([live, later]),
      'PD',
      parseFootballData(answer),
      NOW,
      ids,
    );
    expect(live).toMatchObject({ status: 'live', homeScore: 0, awayScore: 1 });
    expect(later.homeScore).toBeNull();
    expect(ids).toEqual(
      new Map([
        ['la-liga:353839', 564794],
        ['la-liga:353842', 564790],
      ]),
    );
    expect(line).toBe('La Liga: football-data.org linked 2 games, scored 1');
  });

  it('never replaces a score ge gave', () => {
    const live = match({ homeScore: 1, awayScore: 1 });
    addFootballDataScores(
      competition([live]),
      'PD',
      parseFootballData(answer),
      NOW,
      new Map(),
    );
    expect(live).toMatchObject({ homeScore: 1, awayScore: 1 });
  });

  it('asks every league around now in one request', () => {
    expect(footballDataUrl(['PL', 'BSA'], NOW)).toBe(
      'https://api.football-data.org/v4/matches?competitions=PL,BSA&dateFrom=2026-12-20&dateTo=2026-12-22',
    );
  });
});
