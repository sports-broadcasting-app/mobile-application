import { addAgendaScores, liveAgendaBody, parseAgendaScores } from './geAgenda';

import type { CompetitionData, Match } from '../../src/shared/api/snapshot';

const NOW = Date.parse('2026-12-20T13:45:00-03:00');

const agendaGame = (
  id: number,
  home: string,
  score: [number | null, number | null],
) => ({
  match: {
    id,
    scoreboard: { home: score[0], away: score[1] },
    firstContestant: { popularName: home },
    secondContestant: { popularName: 'Outro' },
  },
});

// The shape geql answered on 2026-12-20: games ge follows live carry the
// running score, the others none until the result.
const answer = JSON.stringify({
  data: {
    agenda: {
      now: [
        agendaGame(354583, 'Arsenal', [1, 0]),
        agendaGame(353839, 'Celta', [null, null]),
      ],
      past: [agendaGame(354586, 'Brighton', [4, 0])],
    },
  },
});

const team = (id: string, name: string) => ({
  id,
  name,
  code: name.slice(0, 3).toUpperCase(),
  badgeUrl: null,
});

const match = (over: Partial<Match>): Match => ({
  id: '354583',
  competition: 'premier-league',
  startsAt: '2026-12-20T13:30:00-03:00',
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
  slug: 'premier-league',
  sport: 'futebol',
  name: 'Premier League',
  label: 'Premier League',
  season: '2026/27',
  teams: [
    team('1', 'Arsenal'),
    team('2', 'Manchester United'),
    team('3', 'Brighton'),
    team('4', 'Ipswich'),
  ],
  matches,
  standings: [],
});

describe('parseAgendaScores', () => {
  it('keeps only games with both numbers, live or finished', () => {
    const scores = parseAgendaScores(answer);
    expect(scores.get('354583')).toEqual({
      status: 'live',
      home: 'Arsenal',
      homeScore: 1,
      awayScore: 0,
    });
    expect(scores.get('354586')?.status).toBe('finished');
    expect(scores.has('353839')).toBe(false);
  });

  it('reads an error answer as no scores', () => {
    expect(parseAgendaScores('{"errors":[{}],"data":null}').size).toBe(0);
  });
});

describe('addAgendaScores', () => {
  it('scores live games and closes those ge says are over', async () => {
    const live = match({});
    const over = match({
      id: '354586',
      homeTeamId: '3',
      awayTeamId: '4',
      startsAt: '2026-12-20T11:00:00-03:00',
    });
    const fetchAgenda = jest.fn(async () => answer);
    const line = await addAgendaScores(competition([live, over]), {
      now: NOW,
      fetchAgenda,
    });
    expect(fetchAgenda).toHaveBeenCalledTimes(1);
    expect(fetchAgenda).toHaveBeenCalledWith('2026-12-20');
    expect(live).toMatchObject({ status: 'live', homeScore: 1, awayScore: 0 });
    expect(over).toMatchObject({
      status: 'finished',
      homeScore: 4,
      awayScore: 0,
    });
    expect(line).toBe(
      'Premier League: ge agenda asked for 2026-12-20, 2 of 2 games scored',
    );
  });

  it('leaves a game whose id points at other teams', async () => {
    const other = match({ homeTeamId: '3', awayTeamId: '4' });
    await addAgendaScores(competition([other]), {
      now: NOW,
      fetchAgenda: async () => answer,
    });
    expect(other.homeScore).toBeNull();
  });

  it('asks nothing without live or unscored finished games', async () => {
    const fetchAgenda = jest.fn(async () => answer);
    const done = match({ status: 'finished', homeScore: 2, awayScore: 2 });
    const later = match({ status: 'scheduled' });
    const line = await addAgendaScores(competition([done, later]), {
      now: NOW,
      fetchAgenda,
    });
    expect(fetchAgenda).not.toHaveBeenCalled();
    expect(line).toBe('Premier League: no live score to ask');
  });

  it('never throws: a failure is a warning and the games stay', async () => {
    const live = match({});
    const line = await addAgendaScores(competition([live]), {
      now: NOW,
      fetchAgenda: async () => {
        throw new Error('geql answered 500');
      },
    });
    expect(line).toContain(
      '::warning::Premier League: ge agenda scores skipped',
    );
    expect(live.homeScore).toBeNull();
  });

  it('sends the agenda query for the date', () => {
    expect(liveAgendaBody('2026-12-20')).toMatchObject({
      operationName: 'GetLiveAgenda',
      variables: { date: '2026-12-20' },
    });
  });
});
