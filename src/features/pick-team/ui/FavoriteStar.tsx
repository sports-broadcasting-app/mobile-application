import { useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import { useTheme } from '@/shared/theme/ThemeContext';
import { iconSize, radius, touchTarget } from '@/shared/theme/designTokens';
import { enterEasing, motion } from '@/shared/lib/motion';
import { successFeedback, tapFeedback } from '@/shared/lib/haptics';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';

/** The sparks around a star just picked, by angle. */
const SPARK_ANGLES = [0, 60, 120, 180, 240, 300];
const SPARK_DISTANCE = 22;

interface FavoriteStarProps {
  active: boolean;
  /** Called with the new state: true makes the team the favorite. */
  onChange: (active: boolean) => void;
  /** The team, for the screen reader: "Flamengo". */
  teamName: string;
  testID?: string | undefined;
}

/**
 * The star that makes a team "your team" where it shows (the match detail).
 * Picking it: the star shrinks under the finger, springs back bigger and
 * filled, a ring opens and sparks fly out, with a firm haptic. Unpicking
 * only empties it.
 */
export function FavoriteStar({
  active,
  onChange,
  teamName,
  testID,
}: FavoriteStarProps) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const burst = useRef(new Animated.Value(0)).current;

  const press = () => {
    const next = !active;
    onChange(next);
    if (!next) {
      tapFeedback();
      return;
    }
    successFeedback();
    if (reduce) return;
    burst.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 0.7,
          duration: motion.micro / 2,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          velocity: 8,
          damping: 9,
          stiffness: 220,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(burst, {
        toValue: 1,
        duration: motion.element + motion.micro,
        delay: motion.micro / 2,
        easing: enterEasing,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const fade = burst.interpolate({
    inputRange: [0, 0.15, 1],
    outputRange: [0, 1, 0],
  });

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
      accessibilityLabel={`${teamName} é o seu time`}
      hitSlop={4}
      testID={testID}
      onPress={press}
      style={styles.button}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            borderColor: colors.primary,
            opacity: fade,
            transform: [
              {
                scale: burst.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.6, 1.5],
                }),
              },
            ],
          },
        ]}
      />
      {SPARK_ANGLES.map((angle) => (
        <View
          key={angle}
          pointerEvents="none"
          style={[styles.sparkArm, { transform: [{ rotate: `${angle}deg` }] }]}
        >
          <Animated.View
            style={[
              styles.spark,
              {
                backgroundColor: colors.primary,
                opacity: fade,
                transform: [
                  {
                    translateY: burst.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -SPARK_DISTANCE],
                    }),
                  },
                ],
              },
            ]}
          />
        </View>
      ))}
      <Animated.View style={{ transform: [{ scale }] }}>
        <Icon
          name={active ? 'star' : 'star-outline'}
          size={iconSize.lg}
          color={active ? colors.primary : colors.textTertiary}
        />
      </Animated.View>
    </Pressable>
  );
}

const SPARK = 5;

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    height: touchTarget,
    justifyContent: 'center',
    width: touchTarget,
  },
  ring: {
    borderRadius: radius.pill,
    borderWidth: 2,
    height: touchTarget - 8,
    position: 'absolute',
    width: touchTarget - 8,
  },
  sparkArm: {
    alignItems: 'center',
    height: 0,
    justifyContent: 'center',
    position: 'absolute',
    width: 0,
  },
  spark: {
    borderRadius: SPARK / 2,
    height: SPARK,
    position: 'absolute',
    width: SPARK,
  },
});
