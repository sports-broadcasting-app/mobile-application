import type { Match, RaceSession } from '@/shared/api/snapshot';
import {
  flamengo,
  footballMatch,
  palmeiras,
  raceSessions,
} from '@/test/fixtures';
import {
  buildWidgetPayload,
  isLive,
  nextFavorite,
  toWidgetPayload,
  visibleItems,
  widgetWindow,
} from './widgetPayload';

// Sunday 29/11/2026, 10:00 in São Paulo (jest runs in America/Sao_Paulo).
const NOW = Date.parse('2026-11-29T10:00:00-03:00');

const match = (
  id: string,
  startsAt: string,
  over: Partial<Match> = {},
): Match => ({
  ...footballMatch,
  id,
  startsAt,
  status: 'scheduled',
  homeScore: null,
  awayScore: null,
  ...over,
});

const session: RaceSession = {
  ...raceSessions[0]!,
  id: 's1',
  grandPrixId: 'gp-do-catar-2026',
  grandPrix: 'GP do Catar',
  name: 'Corrida',
  startsAt: '2026-11-29T13:00:00-03:00',
  status: 'scheduled',
};

const teamsById = new Map([
  [flamengo.id, flamengo],
  [palmeiras.id, palmeiras],
]);

function payload(matches: Match[], sessions: RaceSession[] = [session]) {
  return buildWidgetPayload({
    matches,
    sessions,
    teamsById,
    followed: ['serie-a', 'f1'],
    favorites: { 'serie-a': flamengo.id },
    now: NOW,
  });
}

describe('widget payload', () => {
  it('covers today and the next two days', () => {
    const { from, to } = widgetWindow(NOW);
    expect(new Date(from).toISOString()).toBe('2026-11-29T03:00:00.000Z');
    expect(to - from).toBe(3 * 24 * 60 * 60 * 1000);
  });

  it('lists games and sessions of followed competitions by time', () => {
    const { items } = payload([
      match('m2', '2026-11-29T16:00:00-03:00'),
      match('m1', '2026-11-29T09:00:00-03:00', {
        status: 'live',
        homeScore: 1,
        awayScore: 1,
      }),
      match('nba', '2026-11-29T20:00:00-03:00', { competition: 'nba' }),
      match('adiado', '2026-11-29T18:00:00-03:00', { status: 'postponed' }),
    ]);
    expect(items.map((item) => item.id)).toEqual(['m1', 's1', 'm2']);
    expect(items[0]).toMatchObject({
      path: '/match/m1',
      sport: 'futebol',
      competition: 'Brasileirão',
      score: '1 × 1',
      favorite: true,
      channels: footballMatch.channels,
    });
    expect(items[0]!.title).toContain(' × ');
    expect(items[1]).toMatchObject({
      path: '/grand-prix/gp-do-catar-2026',
      title: 'GP do Catar · Corrida',
      home: null,
      favorite: false,
    });
  });

  it('shows today’s games not over, live first', () => {
    const data = payload([
      match('cedo', '2026-11-29T06:00:00-03:00', { status: 'finished' }),
      match('tarde', '2026-11-29T16:00:00-03:00'),
      // Started 30 min ago with no fresh data: live by the clock.
      match('agora', '2026-11-29T09:30:00-03:00'),
    ]);
    const { day, items } = visibleItems(data, NOW);
    expect(day).toBe('today');
    expect(items.map((item) => item.id)).toEqual(['agora', 's1', 'tarde']);
    expect(isLive(items[0]!, NOW)).toBe(true);
    expect(isLive(items[1]!, NOW)).toBe(false);
  });

  it('moves on to tomorrow once today is over', () => {
    const data = payload(
      [
        match('hoje', '2026-11-29T06:00:00-03:00', { status: 'finished' }),
        match('amanha', '2026-11-30T16:00:00-03:00'),
      ],
      [],
    );
    expect(visibleItems(data, NOW)).toMatchObject({
      day: 'tomorrow',
      items: [{ id: 'amanha' }],
    });
    expect(visibleItems(payload([], []), NOW)).toEqual({
      day: 'today',
      items: [],
    });
  });

  it('picks the favorite’s live game, else its next one', () => {
    const data = payload([
      match('depois', '2026-11-30T16:00:00-03:00'),
      match('agora', '2026-11-29T09:30:00-03:00'),
    ]);
    expect(nextFavorite(data, NOW)?.id).toBe('agora');
    const later = Date.parse('2026-11-29T23:00:00-03:00');
    expect(nextFavorite(data, later)?.id).toBe('depois');
    const none = buildWidgetPayload({
      matches: [match('m', '2026-11-29T16:00:00-03:00')],
      sessions: [],
      teamsById,
      followed: ['serie-a'],
      favorites: {},
      now: NOW,
    });
    expect(nextFavorite(none, NOW)).toBeNull();
  });

  it('reads back a stored payload, dropping what does not read', () => {
    const data = payload([match('m1', '2026-11-29T16:00:00-03:00')]);
    expect(toWidgetPayload(JSON.parse(JSON.stringify(data)))).toEqual(data);
    expect(toWidgetPayload({ version: 2, items: [] })).toBeNull();
    const broken = { ...data, items: [{ id: 'x' }, ...data.items] };
    expect(toWidgetPayload(broken)?.items.map((i) => i.id)).toEqual([
      's1',
      'm1',
    ]);
  });
});
