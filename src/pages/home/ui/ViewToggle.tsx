import { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '@/shared/theme/ThemeContext';
import { GlassSurface } from '@/shared/ui/GlassSurface';
import { shadows } from '@/shared/theme/designTokens';
import type { HomeView } from '../model/useHomeView';

const SEGMENT_WIDTH = 40;
const SEGMENT_HEIGHT = 32;
const PADDING = 2;
const GAP = 2;
const ICON = 20;

/**
 * C2 "card do jogo" (two lines = the teams, play = where it is on) and A3
 * "lista com play" (one play per game, in time order), on the 24 pt grid of
 * the tab and sport icons: outline when not chosen, filled when chosen.
 */
export function ViewModeIcon({
  view,
  filled,
  color,
  hole,
}: {
  view: HomeView;
  filled: boolean;
  color: string;
  /** Knocked-out details of the filled glyph: the knob's color. */
  hole: string;
}) {
  const stroke = { stroke: color, strokeLinecap: 'round' as const };
  if (view === 'cards') {
    return filled ? (
      <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
        <Rect x={1.5} y={4} width={21} height={16} rx={3.5} fill={color} />
        <Path
          d="M6 10h6.5M6 14h6.5"
          stroke={hole}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Path d="M15 9.2v5.6l4.4-2.8z" fill={hole} />
      </Svg>
    ) : (
      <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
        <Rect
          x={2.5}
          y={5}
          width={19}
          height={14}
          rx={3}
          fill="none"
          strokeWidth={2}
          {...stroke}
        />
        <Path d="M6.5 10h5M6.5 14h5" strokeWidth={2} {...stroke} />
        <Path d="M14.5 9.6v4.8l3.8-2.4z" fill={color} />
      </Svg>
    );
  }
  return filled ? (
    <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
      <Path
        d="M3 3.8v4.4l3.8-2.2z M3 9.8v4.4l3.8-2.2z M3 15.8v4.4l3.8-2.2z"
        fill={color}
      />
      <Path d="M10 6h10.5M10 12h7.5M10 18h10.5" strokeWidth={3} {...stroke} />
    </Svg>
  ) : (
    <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
      <Path
        d="M3.5 4.3v3.4l2.9-1.7z M3.5 10.3v3.4l2.9-1.7z M3.5 16.3v3.4l2.9-1.7z"
        fill={color}
      />
      <Path d="M10 6h10.5M10 12h7.5M10 18h10.5" strokeWidth={2} {...stroke} />
    </Svg>
  );
}

const VIEWS: { view: HomeView; label: string; announce: string }[] = [
  { view: 'cards', label: 'Ver em cards', announce: 'Jogos em cards' },
  { view: 'agenda', label: 'Ver em agenda', announce: 'Jogos em agenda' },
];

/**
 * Cards or Agenda, beside the Jogos title. The chosen side sits under a
 * glass lens that slides across and stretches on the way, like iOS 26's
 * Liquid Glass; drawn by the app, so Android gets the same.
 */
export function ViewToggle({
  value,
  onChange,
}: {
  value: HomeView;
  onChange: (view: HomeView) => void;
}) {
  const { colors } = useTheme();
  const index = value === 'cards' ? 0 : 1;
  const position = useRef(new Animated.Value(index)).current;
  const stretch = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(position, {
        toValue: index,
        useNativeDriver: true,
        damping: 16,
        stiffness: 220,
        mass: 0.9,
      }),
      // The lens widens and flattens while it moves, then settles.
      Animated.sequence([
        Animated.timing(stretch, {
          toValue: 1,
          duration: 110,
          useNativeDriver: true,
        }),
        Animated.spring(stretch, {
          toValue: 0,
          useNativeDriver: true,
          damping: 9,
          stiffness: 260,
        }),
      ]),
    ]).start();
  }, [index, position, stretch]);

  const lens = {
    transform: [
      {
        translateX: position.interpolate({
          inputRange: [0, 1],
          outputRange: [0, SEGMENT_WIDTH + GAP],
        }),
      },
      {
        scaleX: stretch.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 1.28],
        }),
      },
      {
        scaleY: stretch.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 0.86],
        }),
      },
    ],
  };

  return (
    <GlassSurface style={styles.track}>
      <Animated.View
        pointerEvents="none"
        testID="view-toggle-lens"
        style={[
          styles.lens,
          {
            backgroundColor: colors.surface,
            borderColor: colors.glassBorder,
          },
          lens,
        ]}
      />
      <View style={styles.row}>
        {VIEWS.map(({ view, label, announce }) => {
          const selected = view === value;
          return (
            <TouchableOpacity
              key={view}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              testID={`view-${view}`}
              hitSlop={{ top: 6, bottom: 6 }}
              style={styles.segment}
              onPress={() => {
                if (selected) return;
                onChange(view);
                AccessibilityInfo.announceForAccessibility(announce);
              }}
            >
              <ViewModeIcon
                view={view}
                filled={selected}
                color={selected ? colors.textPrimary : colors.textTertiary}
                hole={colors.surface}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  track: {
    borderRadius: (SEGMENT_HEIGHT + PADDING * 2) / 2,
    padding: PADDING,
  },
  row: {
    flexDirection: 'row',
    gap: GAP,
  },
  segment: {
    alignItems: 'center',
    height: SEGMENT_HEIGHT,
    justifyContent: 'center',
    width: SEGMENT_WIDTH,
  },
  lens: {
    ...shadows.sm,
    borderRadius: SEGMENT_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    height: SEGMENT_HEIGHT,
    left: PADDING,
    position: 'absolute',
    top: PADDING,
    width: SEGMENT_WIDTH,
  },
});
