import { renderHook } from '@testing-library/react-native';
import { useScoreChange } from './useScoreChange';

describe('useScoreChange', () => {
  it('is nothing for the first score seen', () => {
    const { result } = renderHook(() => useScoreChange(1, 0));
    expect(result.current).toBeNull();
  });

  it('tells which side went up, once per change', () => {
    const { result, rerender } = renderHook(
      ({ home, away }: { home: number | null; away: number | null }) =>
        useScoreChange(home, away),
      { initialProps: { home: 1, away: 0 } },
    );
    rerender({ home: 1, away: 1 });
    expect(result.current).toEqual({ key: 1, home: 0, away: 1 });
    rerender({ home: 2, away: 1 });
    expect(result.current).toEqual({ key: 2, home: 1, away: 0 });
  });

  it('ignores a correction down and a score appearing at kickoff', () => {
    const { result, rerender } = renderHook(
      ({ home, away }: { home: number | null; away: number | null }) =>
        useScoreChange(home, away),
      {
        initialProps: {
          home: null as number | null,
          away: null as number | null,
        },
      },
    );
    rerender({ home: 0, away: 0 });
    expect(result.current).toBeNull();
    rerender({ home: 1, away: 0 });
    rerender({ home: 0, away: 0 });
    expect(result.current?.key).toBe(1);
  });
});
