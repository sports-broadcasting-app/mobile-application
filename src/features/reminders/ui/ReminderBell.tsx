import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/shared/theme/ThemeContext';
import { radius } from '@/shared/theme/designTokens';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';

/** The bell, drawn like the sport icons: 24 pt grid, 2 pt round strokes. */
const BODY = 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z';
const NUB = 'M12 3.2v1.8';
const CLAPPER = 'M10 20.5a2 2 0 0 0 4 0';
/** The sound marks outside the bell, shown while the reminders are on. */
const WAVES = 'M3.2 9.6a9.6 9.6 0 0 1 2.7-5.4M20.8 9.6a9.6 9.6 0 0 0-2.7-5.4';

/** Turning on: the bell rings and the marks come out. */
export const BELL_RING_MS = 700;
/** Turning off: the marks go back in and the bell settles. */
export const BELL_REST_MS = 300;
const FADE_MS = 150;

const TILE = 34;
const GLYPH = 20;

type Props = {
  on: boolean;
  /**
   * Moves only after the user flips the switch: the stored choice loading
   * when the screen opens just shows the right state.
   */
  animate: boolean;
};

function Glyph({
  d,
  stroke,
  fill,
}: {
  d: string;
  stroke: string;
  fill?: string | undefined;
}) {
  return (
    <Svg width={GLYPH} height={GLYPH} viewBox="0 0 24 24">
      <Path
        d={d}
        fill={fill ?? 'none'}
        stroke={stroke}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * The reminders icon of Configurações, on the 34 pt well of the settings
 * rows (canvas "Notificações com sino", option B). Off: the bell in outline,
 * like the sport icons below it. On: filled `primary` on a `primarySoft`
 * well, with the sound marks outside it for as long as it stays on.
 * Turning on rings it once (it swings from the top, the clapper the other
 * way, the marks pop out); turning off pulls the marks in and the bell dips.
 * Native driver only, the same on iOS and Android; with "Reduce motion" the
 * drawings only cross-fade.
 */
export function ReminderBell({ on, animate }: Props) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  // 0 off, 1 on: the cross-fade, the well and the marks.
  const level = useRef(new Animated.Value(on ? 1 : 0)).current;
  // 0 → 1 while it rings; 1 at rest.
  const ring = useRef(new Animated.Value(1)).current;
  // 0 → 1 while it settles after turning off; 1 at rest.
  const dip = useRef(new Animated.Value(1)).current;
  const wasOn = useRef(on);

  useEffect(() => {
    if (on === wasOn.current) return;
    wasOn.current = on;
    if (!animate || reduceMotion) {
      ring.setValue(1);
      dip.setValue(1);
      if (!animate) {
        level.setValue(on ? 1 : 0);
        return;
      }
      Animated.timing(level, {
        toValue: on ? 1 : 0,
        duration: FADE_MS,
        useNativeDriver: true,
      }).start();
      return;
    }
    const fade = Animated.timing(level, {
      toValue: on ? 1 : 0,
      duration: on ? FADE_MS : BELL_REST_MS,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    const motion = on ? ring : dip;
    motion.setValue(0);
    Animated.parallel([
      fade,
      Animated.timing(motion, {
        toValue: 1,
        duration: on ? BELL_RING_MS : BELL_REST_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ]).start();
  }, [on, animate, reduceMotion, level, ring, dip]);

  const moves = useMemo(() => {
    const unit = GLYPH / 24;
    const keys = [0, 0.12, 0.3, 0.48, 0.66, 0.84, 1];
    return {
      outline: level.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
      bell: {
        // Hangs from its top: the nub at y 3.5 of 24.
        transformOrigin: '50% 14.6%',
        transform: [
          {
            rotate: ring.interpolate({
              inputRange: keys,
              outputRange: [
                '0deg',
                '-22deg',
                '18deg',
                '-12deg',
                '7deg',
                '-3deg',
                '0deg',
              ],
            }),
          },
          {
            translateY: dip.interpolate({
              inputRange: [0, 0.4, 1],
              outputRange: [0, 1.5 * unit, 0],
            }),
          },
          {
            scale: dip.interpolate({
              inputRange: [0, 0.4, 1],
              outputRange: [1, 0.9, 1],
            }),
          },
        ],
      },
      clapper: {
        transform: [
          {
            translateX: ring.interpolate({
              inputRange: keys,
              outputRange: [0, 1.4, -1.2, 0.8, -0.5, 0, 0].map((x) => x * unit),
            }),
          },
        ],
      },
      waves: {
        // Out with the first swing, and they stay while it is on.
        opacity: Animated.multiply(
          level,
          ring.interpolate({
            inputRange: [0, 0.1, 0.3, 1],
            outputRange: [0, 0, 1, 1],
          }),
        ),
        transform: [
          {
            scale: Animated.multiply(
              level.interpolate({
                inputRange: [0, 1],
                outputRange: [0.5, 1],
              }),
              ring.interpolate({
                inputRange: [0, 0.1, 0.35, 0.55, 1],
                outputRange: [1, 1, 1.2, 1, 1],
              }),
            ),
          },
        ],
      },
    };
  }, [level, ring, dip]);

  return (
    <View
      testID="reminder-bell"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, { backgroundColor: colors.surfaceAlt }]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.tileOn,
          { backgroundColor: colors.primarySoft, opacity: level },
        ]}
      />
      <View style={styles.glyph}>
        <Animated.View
          testID="reminder-bell-waves"
          style={[StyleSheet.absoluteFill, moves.waves]}
        >
          <Glyph d={WAVES} stroke={colors.primary} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, moves.bell]}>
          <Animated.View
            testID="reminder-bell-outline"
            style={[StyleSheet.absoluteFill, { opacity: moves.outline }]}
          >
            <Glyph d={`${BODY}${NUB}`} stroke={colors.textSecondary} />
          </Animated.View>
          <Animated.View
            testID="reminder-bell-filled"
            style={[StyleSheet.absoluteFill, { opacity: level }]}
          >
            <Glyph
              d={`${BODY}${NUB}`}
              stroke={colors.primary}
              fill={colors.primary}
            />
          </Animated.View>
          <Animated.View
            style={[StyleSheet.absoluteFill, { opacity: moves.outline }]}
          >
            <Animated.View style={[StyleSheet.absoluteFill, moves.clapper]}>
              <Glyph d={CLAPPER} stroke={colors.textSecondary} />
            </Animated.View>
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: level }]}>
            <Animated.View style={[StyleSheet.absoluteFill, moves.clapper]}>
              <Glyph d={CLAPPER} stroke={colors.primary} />
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    borderRadius: radius.sm,
    height: TILE,
    justifyContent: 'center',
    overflow: 'hidden',
    width: TILE,
  },
  tileOn: {
    borderRadius: radius.sm,
  },
  glyph: {
    height: GLYPH,
    width: GLYPH,
  },
});
