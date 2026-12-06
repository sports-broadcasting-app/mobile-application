import { AccessibilityInfo, Animated } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { DAY_TRANSITION_MS, useDayTransition } from './useDayTransition';

describe('useDayTransition', () => {
  afterEach(() => jest.restoreAllMocks());

  it('plays the splash on a day change, in the way it went', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(false);
    const timing = jest.spyOn(Animated, 'timing');
    const { result, rerender } = renderHook(
      ({ offset }: { offset: number }) => useDayTransition(offset),
      { initialProps: { offset: 0 } },
    );
    await act(async () => {});
    // Nothing on mount.
    expect(timing).not.toHaveBeenCalled();
    rerender({ offset: 1 });
    expect(result.current).toMatchObject({ previous: 0, direction: 1 });
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0]![1]).toMatchObject({
      duration: DAY_TRANSITION_MS,
      useNativeDriver: true,
    });
    rerender({ offset: 0 });
    expect(result.current).toMatchObject({ previous: 1, direction: -1 });
  });

  it('only swaps the day with Reduce motion on', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(true);
    const timing = jest.spyOn(Animated, 'timing');
    const { rerender } = renderHook(
      ({ offset }: { offset: number }) => useDayTransition(offset),
      {
        initialProps: { offset: 0 },
      },
    );
    await act(async () => {});
    rerender({ offset: 1 });
    expect(timing).not.toHaveBeenCalled();
  });
});
