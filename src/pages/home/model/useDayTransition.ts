import { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';

/** The whole day change, as the splash: twin play, date and list. */
export const DAY_TRANSITION_MS = 520;

export interface DayTransition {
  /** 0 → 1 while a day change plays; 1 at rest. */
  progress: Animated.Value;
  /** The day shown before the change (the date that grows and fades). */
  previous: number;
  /** 1 going forward (▶), -1 back (◀). */
  direction: 1 | -1;
}

/**
 * Runs the splash effect whenever the picked day changes: the change is read
 * during render (no frame of the new day at rest), and the timeline is reset
 * before paint. With Reduce motion on it stays at rest: only the day swaps.
 */
export function useDayTransition(offset: number): DayTransition {
  const reduceMotion = useReduceMotion();
  const progress = useRef(new Animated.Value(1)).current;
  const [state, setState] = useState<{
    offset: number;
    previous: number;
    direction: 1 | -1;
  }>({ offset, previous: offset, direction: 1 });

  if (state.offset !== offset) {
    setState({
      offset,
      previous: state.offset,
      direction: offset > state.offset ? 1 : -1,
    });
  }

  useLayoutEffect(() => {
    if (state.previous === state.offset || reduceMotion) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: DAY_TRANSITION_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [state, reduceMotion, progress]);

  return {
    progress,
    previous: state.previous,
    direction: state.direction,
  };
}
