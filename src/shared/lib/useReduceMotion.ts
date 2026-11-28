import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** The system's "Reduce motion" / "Remove animations", kept up to date. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (alive) setReduce(value);
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduce,
    );
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);

  return reduce;
}
