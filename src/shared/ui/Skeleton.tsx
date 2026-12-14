import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTheme } from '@/shared/theme/ThemeContext';
import { radius, spacing } from '@/shared/theme/designTokens';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';

/** Half a breath of the placeholders, in ms. */
export const SKELETON_PULSE_MS = 800;

/** A soft pulse shared by every placeholder of a list, so they glow as one. */
function usePulse() {
  const reduce = useReduceMotion();
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduce) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: SKELETON_PULSE_MS,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: SKELETON_PULSE_MS,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduce]);

  return pulse;
}

/**
 * Placeholder game cards while the first data comes in: the shape of the
 * list to come instead of an empty screen or a spinner. The real cards take
 * their place with their entrance.
 */
export function SkeletonList({ count = 4 }: { count?: number }) {
  const { colors } = useTheme();
  const pulse = usePulse();
  const bar = { backgroundColor: colors.surfaceAlt };

  return (
    <Animated.View
      accessible
      accessibilityLabel="Carregando os jogos"
      accessibilityRole="progressbar"
      testID="skeleton-list"
      style={[styles.list, { opacity: pulse }]}
    >
      <View style={[styles.header, bar]} />
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          style={[styles.card, { backgroundColor: colors.surface }]}
        >
          <View style={[styles.meta, bar]} />
          <View style={styles.teams}>
            <View style={[styles.circle, bar]} />
            <View style={[styles.name, bar]} />
            <View style={[styles.circle, bar]} />
          </View>
          <View style={[styles.pill, bar]} />
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  header: {
    borderRadius: radius.sm,
    height: 12,
    marginBottom: spacing.xs,
    marginHorizontal: spacing.xl,
    width: 120,
  },
  card: {
    borderRadius: radius.lg,
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
  },
  meta: {
    borderRadius: radius.sm,
    height: 10,
    width: 90,
  },
  teams: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  circle: {
    borderRadius: radius.pill,
    height: 28,
    width: 28,
  },
  name: {
    borderRadius: radius.sm,
    flex: 1,
    height: 14,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    height: 22,
    width: 84,
  },
});
