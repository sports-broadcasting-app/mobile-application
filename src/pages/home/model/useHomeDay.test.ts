import { renderHook } from '@testing-library/react-native';
import { useHomeDay } from './useHomeDay';
import { scheduledMatch } from '@/test/fixtures';

jest.mock('@/entities/team/model/FavoritesContext', () => ({
  useFavorites: () => ({ favorites: { masculina: '1' } }),
}));

jest.mock('@/shared/api/queries', () => ({
  sortForDisplay: (matches: unknown[]) => matches,
  useDayMatches: () => {
    const fixtures = jest.requireActual('@/test/fixtures');
    return {
      data: [
        fixtures.scheduledMatch,
        { ...fixtures.footballMatch, status: 'scheduled' },
      ],
    };
  },
  useDaySessions: () => ({ data: [] }),
  useEventDays: () => new Set<number>(),
}));

describe('useHomeDay', () => {
  it('splits the day into your teams and the rest, and shows only that day', () => {
    const { result } = renderHook(() =>
      useHomeDay(new Date(), 0, 'todos', ['masculina', 'serie-a']),
    );
    expect(result.current.sections.map((s) => s.key)).toEqual([
      'mine',
      'serie-a',
    ]);
    expect(result.current.isEmpty).toBe(false);
    // Nothing from other days, even on a light day.
    expect(result.current).not.toHaveProperty('next');
    expect(result.current.isFavoriteMatch(scheduledMatch)).toBe(true);
  });
});
