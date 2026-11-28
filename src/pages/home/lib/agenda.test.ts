import { buildAgenda } from './agenda';
import type { HomeSection } from './home';
import { finishedMatch, raceSessions, scheduledMatch } from '@/test/fixtures';
import type { Match } from '@/shared/api/snapshot';

const at = (iso: string, patch: Partial<Match> = {}): Match => ({
  ...scheduledMatch,
  startsAt: iso,
  ...patch,
});

const early = at('2026-11-28T16:00:00-03:00', { id: 'a' });
const live = at('2026-11-28T18:30:00-03:00', { id: 'b', status: 'live' });
const lateA = at('2026-11-28T21:00:00-03:00', { id: 'c' });
const lateB = at('2026-11-28T21:00:00-03:00', { id: 'd' });
const done = { ...finishedMatch, startsAt: '2026-11-28T11:00:00-03:00' };
const [, qualifying] = raceSessions;

const sections: HomeSection[] = [
  {
    key: 'mine',
    title: 'Seus times',
    favorite: true,
    matches: [lateA],
    sessions: [],
  },
  {
    key: 'masculina',
    title: 'Superliga',
    matches: [lateB, live, early, done, lateA],
    sessions: [],
  },
  { key: 'f1', title: 'F1', matches: [], sessions: [qualifying!] },
];
const evening = Date.parse('2026-11-28T18:45:00-03:00');

describe('buildAgenda', () => {
  it('lists each game once, by time, with games of the same time together', () => {
    const { groups } = buildAgenda(sections, evening, true);
    expect(groups.map((g) => [g.time, g.items.map((i) => i.key)])).toEqual([
      ['15:00', ['s-7237']],
      ['16:00', ['m-a']],
      ['18:30', ['m-b']],
      ['21:00', ['m-c', 'm-d']],
    ]);
  });

  it('folds today’s finished games and marks where now falls', () => {
    const agenda = buildAgenda(sections, evening, true);
    expect(agenda.finished.map((i) => i.key)).toEqual(['m-101']);
    // 15:00, 16:00 and 18:30 already started.
    expect(agenda.nowAt).toBe(3);
    expect(agenda.groups.find((g) => g.time === '18:30')?.live).toBe(true);
    expect(agenda.groups.find((g) => g.time === '21:00')?.live).toBe(false);
  });

  it('keeps every game in place on another day, without a now line', () => {
    const agenda = buildAgenda(sections, evening, false);
    expect(agenda.finished).toEqual([]);
    expect(agenda.nowAt).toBeNull();
    expect(agenda.groups[0]?.time).toBe('11:00');
  });
});
