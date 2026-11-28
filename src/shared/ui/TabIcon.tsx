import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';
import { TAB_ICON_PATHS, type TabIconName } from './tabIconPaths';

/** The motion of a tab icon when its tab becomes the active one. */
export const TAB_ICON_MOTION_MS = 480;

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

/**
 * The tab glyphs (calendar, cup, gear, each with the play), outline when
 * inactive and filled when active. Becoming active plays the canvas option B
 * once: the calendar's rings hop and its page drops while the play slides
 * in; the cup is lifted and wobbles while the play lights up; the gear turns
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
        duration: TAB_ICON_MOTION_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    }
    wasActive.current = active;
  }, [active, motion, reduceMotion]);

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
      </Animated.View>
    </View>
  );
}

type Moves = {
  whole?: object;
  stand?: object;
  body?: object;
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
    return {
      stand: {
        transform: [
          {
            translateY: at(
              [0, 0.25, 0.5, 0.7, 1],
              [0, -2.2 * unit, 0.5 * unit, 0, 0],
            ),
          },
        ],
      },
      body: {
        transformOrigin: '50% 39.6%',
        transform: [
          { scaleY: at([0, 0.05, 0.45, 0.7, 1], [0.2, 0.2, 1.05, 1, 1]) },
        ],
      },
      play: {
        opacity: at([0, 0.3, 0.7, 1], [0, 0, 1, 1]),
        transform: [
          {
            translateX: at(
              [0, 0.3, 0.7, 0.95, 1],
              [-4 * unit, -4 * unit, 0.8 * unit, 0, 0],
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
