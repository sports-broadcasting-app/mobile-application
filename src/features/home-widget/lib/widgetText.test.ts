import type { WidgetItem } from './widgetPayload';
import { dayLabel, whenLabel } from './widgetText';

const NOW = Date.parse('2026-11-29T10:00:00-03:00');
const at = (startsAt: string, endsAt: string): WidgetItem => ({
  id: '1',
  path: '/match/1',
  sport: 'futebol',
  competition: 'Brasileirão',
  startsAt,
  endsAt,
  status: 'scheduled',
  title: 'A × B',
  home: null,
  away: null,
  score: null,
  channels: [],
  favorite: false,
});

describe('widget texts', () => {
  it('says when a game is', () => {
    expect(
      whenLabel(
        at('2026-11-29T09:30:00-03:00', '2026-11-29T11:30:00-03:00'),
        NOW,
      ),
    ).toBe('Ao vivo');
    expect(
      whenLabel(
        at('2026-11-29T18:30:00-03:00', '2026-11-29T20:30:00-03:00'),
        NOW,
      ),
    ).toBe('Hoje · 18:30');
    expect(
      whenLabel(
        at('2026-11-30T16:00:00-03:00', '2026-11-30T18:00:00-03:00'),
        NOW,
      ),
    ).toBe('Amanhã · 16:00');
    expect(
      whenLabel(
        at('2026-12-02T16:00:00-03:00', '2026-12-02T18:00:00-03:00'),
        NOW,
      ),
    ).toMatch(/2 · 16:00$/);
  });

  it('titles the list by its day', () => {
    expect(dayLabel('today', [], NOW)).toBe('Jogos de hoje');
    expect(dayLabel('tomorrow', [], NOW)).toBe('Amanhã');
    expect(
      dayLabel(
        'later',
        [at('2026-12-02T16:00:00-03:00', '2026-12-02T18:00:00-03:00')],
        NOW,
      ),
    ).toMatch(/^Jogos · .* 2$/);
  });
});
