import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';
import { TAB_ICON_PATHS, type TabIconName } from './tabIconPaths';

/** The motion of a tab icon when its tab becomes the active one. */
export const TAB_ICON_MOTION_MS = 480;
/** The calendar's is longer: its old page is torn off and falls. */
export const TAB_ICON_TEAR_MS = 660;

type Props = {
  name: TabIconName;
  active: boolean;
  size: number;
  /** Ink of the outline (inactive). */
  inactiveColor: string;
  /** Fill of the active glyph. */
  activeColor: string;
  /** The play drawn over the active glyph: the lens color behind it. */
  hole: string;
  /** The calendar's torn-off page: the chips' background (controlBg). */
  paper: string;
};

/** One layer of the icon: an SVG the size of the icon, moved as a view. */
function Layer({
  d,
  size,
  fill,
  stroke,
  style,
}: {
  d: string;
  size: number;
  fill?: string | undefined;
  stroke?: string | undefined;
  style?: object | undefined;
}) {
  if (!d) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d={d}
          fill={fill ?? 'none'}
          stroke={stroke ?? 'none'}
          strokeWidth={stroke ? 2 : 0}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}

/** The calendar's old page: paper with the outline ink, perforated on top. */
function Sheet({
  d,
  play,
  size,
  paper,
  ink,
  style,
}: {
  d: string;
  play: string;
  size: number;
  paper: string;
  ink: string;
  style?: object | undefined;
}) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
      testID="tab-icon-sheet"
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d={d}
          fill={paper}
          stroke={ink}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <Path d={play} fill={ink} />
      </Svg>
    </Animated.View>
  );
}

/**
 * The tab glyphs (calendar, cup, gear, each with the play), outline when
 * inactive and filled when active. Becoming active plays the canvas option B
 * once: the calendar's old page is torn off its rings (a tug, the tear on the
 * perforation, then it swings from its left corner and falls) over the new
 * green page, and the play slides in last; the cup is lifted and wobbles while the play lights up; the gear turns
 * one lobe (60°). Native driver only (transforms, opacity), so it runs the
 * same on iOS and Android; with "Reduce motion" on, the icon only switches.
 */
export function TabIcon({
  name,
  active,
  size,
  inactiveColor,
  activeColor,
  hole,
  paper,
}: Props) {
  const reduceMotion = useReduceMotion();
  // 1 = at rest. Becoming active runs it from 0 to 1.
  const motion = useRef(new Animated.Value(1)).current;
  const wasActive = useRef(active);
  const paths = TAB_ICON_PATHS[name];

  useEffect(() => {
    if (active && !wasActive.current && !reduceMotion) {
      motion.setValue(0);
      Animated.timing(motion, {
        toValue: 1,
        duration: name === 'jogos' ? TAB_ICON_TEAR_MS : TAB_ICON_MOTION_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    }
    wasActive.current = active;
  }, [active, motion, reduceMotion, name]);

  const moves = useMemo(
    () => buildMoves(name, motion, size / 24),
    [name, motion, size],
  );

  const box = { width: size, height: size };
  const { outline } = paths;
  const solid = 'solid' in paths ? paths.solid : '';
  // Both drawings stay mounted (only their opacity flips), so the animated
  // layers never unmount between two switches.
  return (
    <View style={box} testID={`tab-icon-${name}`}>
      <View
        style={[StyleSheet.absoluteFill, active ? styles.hidden : null]}
        testID={`tab-icon-${name}-outline`}
      >
        <Svg width={size} height={size} viewBox="0 0 24 24">
          {solid ? <Path d={solid} fill={inactiveColor} /> : null}
          <Path
            d={outline.frame}
            fill="none"
            stroke={inactiveColor}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {outline.lines ? (
            <Path
              d={outline.lines}
              stroke={inactiveColor}
              strokeWidth={2}
              strokeLinecap="round"
            />
          ) : null}
          <Path d={outline.play} fill={inactiveColor} />
        </Svg>
      </View>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          active ? null : styles.hidden,
          moves.whole,
        ]}
        testID={`tab-icon-${name}-filled`}
      >
        {'sheet' in paths ? (
          <>
            {/* Back to front: the new page and its play, the rings and the
                strip (they tug together), the old page torn off on top. */}
            <Layer
              d={paths.page}
              size={size}
              fill={activeColor}
              style={moves.page}
            />
            <Layer d={paths.play} size={size} fill={hole} style={moves.play} />
            <Layer
              d={paths.stand}
              size={size}
              stroke={activeColor}
              style={moves.stand}
            />
            <Layer
              d={paths.top}
              size={size}
              fill={activeColor}
              style={moves.stand}
            />
            <Sheet
              d={paths.sheet}
              play={paths.sheetPlay}
              size={size}
              paper={paper}
              ink={inactiveColor}
              style={moves.sheet}
            />
          </>
        ) : (
          <>
            <Layer
              d={paths.stand}
              size={size}
              stroke={activeColor}
              style={moves.stand}
            />
            <Layer d={solid} size={size} fill={activeColor} />
            <Layer
              d={paths.body}
              size={size}
              fill={activeColor}
              // The gear's lobes keep the outline's 2 pt weight.
              stroke={name === 'configuracoes' ? activeColor : undefined}
              style={moves.body}
            />
            <Layer d={paths.play} size={size} fill={hole} style={moves.play} />
          </>
        )}
      </Animated.View>
    </View>
  );
}

type Moves = {
  whole?: object;
  stand?: object;
  body?: object;
  page?: object;
  sheet?: object;
  play?: object;
};

/** Each icon's moves, as keyframes over the motion (0 → 1); unit = 1/24 of the icon. */
function buildMoves(
  name: TabIconName,
  motion: Animated.Value,
  unit: number,
): Moves {
  const at = (input: number[], output: number[]) =>
    motion.interpolate({ inputRange: input, outputRange: output });
  const angle = (input: number[], output: string[]) =>
    motion.interpolate({ inputRange: input, outputRange: output });

  if (name === 'jogos') {
    // Over TAB_ICON_TEAR_MS (660 ms): tug 0–390 ms, tear and fall 90–570 ms,
    // the play from 300 ms (canvas "Calendário · a folha rasga").
    const tear = [0, 0.136, 0.227, 0.364, 0.636, 0.864, 1];
    return {
      stand: {
        transform: [
          {
            translateY: at(
              [0, 0.136, 0.273, 0.455, 0.591, 1],
              [0, 0.7 * unit, -1.2 * unit, 0.3 * unit, 0, 0],
            ),
          },
        ],
      },
      page: { opacity: at([0, 0.045, 0.18, 1], [0, 0, 1, 1]) },
      sheet: {
        // Swings from its top-left corner, (3, 10.4) on the 24 grid.
        transformOrigin: '12.5% 43.3%',
        opacity: at([0, 0.364, 0.636, 0.864, 1], [1, 1, 0.9, 0, 0]),
        transform: [
          {
            translateX: at(tear, [
              0,
              0,
              0,
              0.6 * unit,
              2 * unit,
              3 * unit,
              3 * unit,
            ]),
          },
          {
            translateY: at(tear, [
              0,
              0.3 * unit,
              0.6 * unit,
              2.5 * unit,
              7 * unit,
              12 * unit,
              12 * unit,
            ]),
          },
          {
            rotate: angle(tear, [
              '0deg',
              '4deg',
              '2deg',
              '14deg',
              '30deg',
              '42deg',
              '42deg',
            ]),
          },
        ],
      },
      play: {
        opacity: at([0, 0.455, 0.773, 1], [0, 0, 1, 1]),
        transform: [
          {
            translateX: at(
              [0, 0.455, 0.773, 1],
              [-4 * unit, -4 * unit, 0.8 * unit, 0],
            ),
          },
        ],
      },
    };
  }
  if (name === 'classificacao') {
    return {
      whole: {
        transformOrigin: '50% 88%',
        transform: [
          {
            translateY: at(
              [0, 0.25, 0.5, 0.75, 1],
              [0, -3 * unit, -3 * unit, -unit, 0],
            ),
          },
          {
            rotate: angle(
              [0, 0.25, 0.5, 0.75, 1],
              ['0deg', '-9deg', '7deg', '-3deg', '0deg'],
            ),
          },
        ],
      },
      play: {
        transformOrigin: '50.8% 41.2%',
        transform: [
          { scale: at([0, 0.2, 0.55, 0.8, 1], [0, 0, 1.3, 0.92, 1]) },
        ],
      },
    };
  }
  return {
    body: {
      transform: [
        {
          rotate: angle([0, 0.6, 0.9, 1], ['-60deg', '8deg', '0deg', '0deg']),
        },
      ],
    },
  };
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
});
