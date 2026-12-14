import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import { enterEasing, motion } from '@/shared/lib/motion';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';

interface EnterMotionProps {
  children: ReactNode;
  /** Where it comes from: an offset in points and a starting scale. */
  from?: { x?: number; y?: number; scale?: number } | undefined;
  delay?: number | undefined;
  duration?: number | undefined;
  /** Off: shows at once (a first paint that should not move). */
  animate?: boolean | undefined;
  style?: StyleProp<ViewStyle>;
  testID?: string | undefined;
}

/**
 * Brings its content in once, when it mounts: from a little off its place,
 * transparent, to where it belongs. The one entrance of the app (lists,
 * sections, chips, detail screens), on the native driver; with "Reduce
 * motion" it only fades.
 */
export function EnterMotion({
  children,
  from = { y: 14 },
  delay = 0,
  duration = motion.element,
  animate = true,
  style,
  testID,
}: EnterMotionProps) {
  const reduce = useReduceMotion();
  const progress = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!animate) return;
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: reduce ? motion.reduced : duration,
      delay: reduce ? 0 : delay,
      easing: enterEasing,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
    // Runs on mount only: a new entrance is a new mount (a new key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moves = !reduce && animate;
  const transform = moves
    ? [
        {
          translateX: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [from.x ?? 0, 0],
          }),
        },
        {
          translateY: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [from.y ?? 0, 0],
          }),
        },
        {
          scale: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [from.scale ?? 1, 1],
          }),
        },
      ]
    : [];

  return (
    <Animated.View
      testID={testID}
      style={[style, { opacity: progress, transform }]}
    >
      {children}
    </Animated.View>
  );
}
