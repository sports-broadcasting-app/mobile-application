import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '@/shared/theme/ThemeContext';
import { radius, spacing, typography } from '@/shared/theme/designTokens';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';

/** One breath of the badge: the dot fades and a ring opens around it. */
export const LIVE_BREATH_MS = 1600;

/**
 * "AO VIVO": a red pill whose dot blinks while a soft ring opens around the
 * pill and fades, like a breath, so a live game catches the eye in a list.
 * The same on iOS and Android, on the native driver; with "Reduce motion"
 * it stands still.
 */
export function LiveBadge({ testID }: { testID?: string | undefined }) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const breath = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduce) {
      breath.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(breath, {
        toValue: 1,
        duration: LIVE_BREATH_MS,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [breath, reduce]);

  return (
    <View testID={testID} style={styles.wrap}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            borderColor: colors.live,
            opacity: breath.interpolate({
              inputRange: [0, 0.1, 1],
              outputRange: [0, 0.5, 0],
            }),
            transform: [
              {
                scaleX: breath.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.18],
                }),
              },
              {
                scaleY: breath.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.6],
                }),
              },
            ],
          },
        ]}
      />
      <View style={[styles.badge, { backgroundColor: colors.live }]}>
        <Animated.View
          style={[
            styles.dot,
            {
              backgroundColor: colors.onLive,
              opacity: breath.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [1, 0.25, 1],
              }),
            },
          ]}
        />
        <AppText tone="onLive" capped style={styles.text}>
          AO VIVO
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    justifyContent: 'center',
  },
  ring: {
    borderRadius: radius.sm + 2,
    borderWidth: 1.5,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  badge: {
    alignItems: 'center',
    borderRadius: radius.sm + 2,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
  },
  dot: {
    borderRadius: 4,
    height: 7,
    width: 7,
  },
  text: {
    fontSize: typography.size.xs + 1,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.4,
  },
});
