import {
  Animated,
  Easing,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppText } from '@/shared/ui/AppText';
import { useTheme } from '@/shared/theme/ThemeContext';
import {
  addDays,
  formatDay,
  formatDayName,
  formatLongDay,
} from '@/shared/lib/date';
import { spacing, touchTarget, typography } from '@/shared/theme/designTokens';
import type { DayTransition } from '../model/useDayTransition';

/** The first day the arrows reach: yesterday's results. */
export const DAY_FIRST_OFFSET = -1;
/** The last: two weekends ahead (race weekends, NFL Sundays). */
export const DAY_LAST_OFFSET = 13;

/** The brand's play, rounded, pointing each way. */
const PLAY_NEXT =
  'M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z';
const PLAY_PREVIOUS =
  'M16 5.5v13a1 1 0 0 1-1.5.86L4 12.86a1 1 0 0 1 0-1.72l10.5-6.5A1 1 0 0 1 16 5.5z';
const GLYPH = 14;
const ARROW_WIDTH = 24;
const ARROW_HEIGHT = 32;

const easeOut = Easing.out(Easing.cubic);
const easeIn = Easing.in(Easing.cubic);

interface DateSwitcherProps {
  today: Date;
  /** The picked day, in days from today. */
  offset: number;
  onChange: (offset: number) => void;
  transition: DayTransition;
}

/**
 * The Jogos header's day: ◀ the day as people say it, with its date, ▶. A
 * change plays the splash: a lighter play slides out from behind the arrow,
 * the old day grows and fades, the new one comes in from behind; ◀ mirrors
 * it. Tapping the day goes back to today.
 */
export function DateSwitcher({
  today,
  offset,
  onChange,
  transition,
}: DateSwitcherProps) {
  const { colors } = useTheme();
  const { progress, previous, direction } = transition;
  const day = addDays(today, offset);
  const before = addDays(today, previous);

  const go = (next: number) => {
    if (next < DAY_FIRST_OFFSET || next > DAY_LAST_OFFSET || next === offset) {
      return;
    }
    onChange(next);
  };

  // The old day: grows and fades over the first 300 ms.
  const exit = {
    opacity: progress.interpolate({
      inputRange: [0, 0.58, 1],
      outputRange: [1, 0, 0],
      easing: easeIn,
    }),
    transform: [
      {
        scale: progress.interpolate({
          inputRange: [0, 0.58, 1],
          outputRange: [1, 1.35, 1.35],
          easing: easeIn,
        }),
      },
    ],
  };
  // The new day: from behind, as the splash's light play, from 115 ms.
  const enter = {
    opacity: progress.interpolate({
      inputRange: [0, 0.22, 0.7, 1],
      outputRange: [0, 0, 1, 1],
    }),
    transform: [
      {
        translateX: progress.interpolate({
          inputRange: [0, 0.22, 1],
          outputRange: [-14 * direction, -14 * direction, 0],
          easing: easeOut,
        }),
      },
    ],
  };

  const arrow = (side: 1 | -1) => {
    const disabled =
      side === 1 ? offset >= DAY_LAST_OFFSET : offset <= DAY_FIRST_OFFSET;
    const d = side === 1 ? PLAY_NEXT : PLAY_PREVIOUS;
    // Only the arrow just pressed pushes its twin out.
    const twin =
      side === direction
        ? {
            opacity: progress.interpolate({
              inputRange: [0, 0.35, 0.7, 1],
              outputRange: [0, 0.6, 0.35, 0],
            }),
            transform: [
              {
                translateX: progress.interpolate({
                  inputRange: [0, 0.35, 0.7, 1],
                  outputRange: [0, 5 * side, 9 * side, 11 * side],
                  easing: easeOut,
                }),
              },
              {
                scale: progress.interpolate({
                  inputRange: [0, 0.7, 1],
                  outputRange: [1, 1.15, 1.4],
                }),
              },
            ],
          }
        : styles.hidden;
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={side === 1 ? 'Próximo dia' : 'Dia anterior'}
        accessibilityState={{ disabled }}
        disabled={disabled}
        testID={side === 1 ? 'day-next' : 'day-previous'}
        // Drawn at 24 × 32; the slop brings the target to 44.
        hitSlop={{ top: 6, bottom: 6, left: 10, right: 10 }}
        style={styles.arrow}
        onPress={() => go(offset + side)}
      >
        <Animated.View style={[styles.twin, twin]} pointerEvents="none">
          <Svg width={GLYPH} height={GLYPH} viewBox="0 0 24 24">
            <Path d={d} fill={colors.primary} />
          </Svg>
        </Animated.View>
        <Svg width={GLYPH} height={GLYPH} viewBox="0 0 24 24">
          <Path d={d} fill={disabled ? colors.textTertiary : colors.primary} />
        </Svg>
      </TouchableOpacity>
    );
  };

  const label = (date: Date, at: number) => (
    <>
      <AppText variant="heading" capped style={styles.name}>
        {formatDayName(date, at)}
      </AppText>
      <AppText variant="meta" tone="secondary" capped>
        {formatDay(date)}
      </AppText>
    </>
  );

  return (
    <View style={styles.row}>
      {arrow(-1)}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`${formatDayName(day, offset)}, ${formatLongDay(day)}`}
        accessibilityHint={offset === 0 ? undefined : 'Volta para hoje'}
        testID="day-today"
        style={styles.day}
        onPress={() => go(0)}
      >
        <Animated.View
          style={[styles.layer, exit]}
          pointerEvents="none"
          testID="day-before"
        >
          {label(before, previous)}
        </Animated.View>
        <Animated.View style={[styles.current, enter]} testID="day-label">
          {label(day, offset)}
        </Animated.View>
      </TouchableOpacity>
      {arrow(1)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  arrow: {
    alignItems: 'center',
    height: ARROW_HEIGHT,
    justifyContent: 'center',
    width: ARROW_WIDTH,
  },
  twin: {
    position: 'absolute',
  },
  hidden: {
    opacity: 0,
  },
  day: {
    alignItems: 'center',
    minHeight: touchTarget,
    justifyContent: 'center',
    minWidth: 96,
    paddingHorizontal: spacing.xs,
  },
  layer: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  current: {
    alignItems: 'center',
  },
  name: {
    fontSize: typography.size.xl + 2,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.3,
  },
});
