import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { motion } from '@/shared/lib/motion';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';

interface RollingScoreProps {
  value: number;
  /** The digits' style; its `lineHeight` is how far they roll. */
  style: StyleProp<TextStyle>;
  testID?: string | undefined;
}

/**
 * A score that rolls: when it goes up, the old number slides up and out
 * while the new one springs in from below, like a scoreboard. The first
 * value just shows; with "Reduce motion" the number simply changes.
 */
export function RollingScore({ value, style, testID }: RollingScoreProps) {
  const reduce = useReduceMotion();
  const [old, setOld] = useState<number | null>(null);
  const shown = useRef(value);
  const roll = useRef(new Animated.Value(1)).current;
  const height = StyleSheet.flatten(style)?.lineHeight ?? 40;

  useEffect(() => {
    if (shown.current === value) return;
    const before = shown.current;
    shown.current = value;
    if (reduce) return;
    setOld(before);
    roll.setValue(0);
    Animated.spring(roll, {
      toValue: 1,
      damping: 14,
      stiffness: 160,
      useNativeDriver: true,
    }).start(() => setOld(null));
    // A spring that never reports (app in the background) still clears.
    const done = setTimeout(() => setOld(null), motion.screen * 2);
    return () => clearTimeout(done);
  }, [value, reduce, roll]);

  return (
    <View style={[styles.window, { height }]} testID={testID}>
      {old !== null && (
        <Animated.View
          style={[
            styles.layer,
            {
              opacity: roll.interpolate({
                inputRange: [0, 0.6],
                outputRange: [1, 0],
                extrapolate: 'clamp',
              }),
              transform: [
                {
                  translateY: roll.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -height],
                  }),
                },
              ],
            },
          ]}
        >
          <AppText capped style={style}>
            {old}
          </AppText>
        </Animated.View>
      )}
      <Animated.View
        style={{
          transform: [
            {
              translateY: roll.interpolate({
                inputRange: [0, 1],
                outputRange: [height, 0],
              }),
            },
          ],
        }}
      >
        <AppText capped style={style}>
          {value}
        </AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: {
    alignItems: 'center',
    overflow: 'hidden',
  },
  layer: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    alignItems: 'center',
  },
});
