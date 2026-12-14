import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { useTheme } from '@/shared/theme/ThemeContext';
import { radius, spacing, typography } from '@/shared/theme/designTokens';
import { motion } from '@/shared/lib/motion';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';

/** How long the "GOL!" tag stays before it fades. */
export const GOAL_TAG_MS = 2600;
/** The confetti around a favorite's goal, by angle (deg). */
const CONFETTI_ANGLES = [-70, -40, -12, 12, 40, 70];
const CONFETTI_DISTANCE = 38;

interface GoalCelebrationProps {
  /** "GOL!", "TOUCHDOWN!"… (`goalLabel`). */
  label: string;
  /** The user's team scored: confetti too. */
  confetti: boolean;
  testID?: string | undefined;
}

/**
 * Pops a tag over the score when it goes up ("GOL!") and lets it fade;
 * confetti flies out when it is the user's team. Mount it with a new key
 * for each goal. Placed by the parent (absolute, over the score).
 */
export function GoalCelebration({
  label,
  confetti,
  testID,
}: GoalCelebrationProps) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const pop = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.sequence([
        reduce
          ? Animated.timing(pop, {
              toValue: 1,
              duration: motion.reduced,
              useNativeDriver: true,
            })
          : Animated.spring(pop, {
              toValue: 1,
              damping: 9,
              stiffness: 200,
              useNativeDriver: true,
            }),
        Animated.delay(GOAL_TAG_MS),
        Animated.timing(pop, {
          toValue: 0,
          duration: motion.element,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(burst, {
        toValue: 1,
        duration: motion.screen + motion.element,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [pop, burst, reduce]);

  const fade = burst.interpolate({
    inputRange: [0, 0.15, 1],
    outputRange: [0, 1, 0],
  });

  return (
    <View pointerEvents="none" style={styles.anchor} testID={testID}>
      {confetti &&
        !reduce &&
        CONFETTI_ANGLES.map((angle, index) => (
          <View
            key={angle}
            style={[styles.arm, { transform: [{ rotate: `${angle}deg` }] }]}
          >
            <Animated.View
              style={[
                styles.piece,
                {
                  backgroundColor:
                    index % 3 === 0
                      ? colors.live
                      : index % 3 === 1
                        ? colors.primary
                        : colors.textPrimary,
                  opacity: fade,
                  transform: [
                    {
                      translateY: burst.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -CONFETTI_DISTANCE],
                      }),
                    },
                    {
                      rotate: burst.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '200deg'],
                      }),
                    },
                  ],
                },
              ]}
            />
          </View>
        ))}
      <Animated.View
        style={[
          styles.tag,
          {
            backgroundColor: colors.primary,
            opacity: pop,
            transform: [
              {
                scale: pop.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.6, 1],
                }),
              },
              {
                translateY: pop.interpolate({
                  inputRange: [0, 1],
                  outputRange: [8, 0],
                }),
              },
            ],
          },
        ]}
      >
        <AppText tone="onPrimary" capped style={styles.tagText}>
          {label}
        </AppText>
      </Animated.View>
    </View>
  );
}

const PIECE = 6;

const styles = StyleSheet.create({
  anchor: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  arm: {
    alignItems: 'center',
    height: 0,
    justifyContent: 'center',
    position: 'absolute',
    width: 0,
  },
  piece: {
    borderRadius: 2,
    height: PIECE,
    position: 'absolute',
    width: PIECE,
  },
  tag: {
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  tagText: {
    fontSize: typography.size.xs + 1,
    fontWeight: typography.weight.heavy,
    letterSpacing: 0.6,
  },
});
