import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { useTheme } from '@/shared/theme/ThemeContext';
import { radius, spacing } from '@/shared/theme/designTokens';
import { AppText } from './AppText';
import { TabIcon } from './TabIcon';
import type { TabIconName } from './tabIconPaths';

/**
 * One tab of the glass bar: the icon alone, or icon and name on the active
 * tab, over a `primarySoft` lens. The name is always the accessibility label.
 *
 * The switch is an `Animated` timeline (300 ms, ease in-out), the same on
 * iOS and Android: the tab's share of the bar, the name's width, the padding
 * and the lens move together. `LayoutAnimation` (used before) did nothing on
 * Android with the new architecture: the tabs jumped to their new widths.
 */
/** Side of the tab glyph: the 24 pt template icons drawn a bit larger. */
export const TAB_ICON_SIZE = 26;
/** Height of a tab inside the bar; also the width of an inactive one. */
export const TAB_HEIGHT = 52;

const DURATION = 300;
const ACTIVE_PADDING = spacing.lg + 2;
/** Clears a pending tab whose navigation never came (pressed and blocked). */
const PENDING_TIMEOUT = 1500;

/**
 * The lens as an opaque color: the play is drawn over the glyph in it, so a
 * translucent `primarySoft` (dark theme) is first laid over `surface`.
 */
export function lensColor(soft: string, base: string): string {
  const rgba = /rgba?\(([^)]+)\)/.exec(soft);
  const hex = /^#([0-9a-f]{6})$/i.exec(base);
  if (!rgba?.[1] || !hex?.[1]) return soft;
  const [r = 0, g = 0, b = 0, a = 1] = rgba[1].split(',').map(Number);
  const baseValue = parseInt(hex[1], 16);
  const mix = (top: number, shift: number) =>
    Math.round(top * a + ((baseValue >> shift) & 255) * (1 - a));
  const value = (mix(r, 16) << 16) | (mix(g, 8) << 8) | mix(b, 0);
  return `#${value.toString(16).padStart(6, '0')}`;
}

type PressHandler = ((event: GestureResponderEvent) => void) | null | undefined;

type Props = {
  label: string;
  /** Calendar, cup or gear (TabIcon), outline or filled with its motion. */
  icon: TabIconName;
  /** Filled in by `TabTrigger asChild`. */
  isFocused?: boolean | undefined;
  onPress?: PressHandler;
  onLongPress?: PressHandler;
  testID?: string | undefined;
};

// The tab just pressed, shared by the bar's buttons: the bar switches on the
// press itself, while the new screen mounts (~200 ms on Android).
let pending: string | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function setPending(label: string | null) {
  pending = label;
  if (pendingTimer) clearTimeout(pendingTimer);
  pendingTimer = label
    ? setTimeout(() => setPending(null), PENDING_TIMEOUT)
    : null;
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getPending = () => pending;

export function TabBarButton({
  label,
  icon,
  isFocused = false,
  onPress,
  onLongPress,
  testID,
}: Props) {
  const { colors } = useTheme();
  const pressed = useSyncExternalStore(subscribe, getPending);
  const active = pressed !== null ? pressed === label : isFocused;
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current;
  const [labelWidth, setLabelWidth] = useState(0);

  // Once the router focuses the pressed tab, it takes over again.
  useEffect(() => {
    if (isFocused && pressed === label) setPending(null);
  }, [isFocused, pressed, label]);

  useEffect(() => {
    // Layout values (flexGrow, width, padding): not on the native driver.
    Animated.timing(progress, {
      toValue: active ? 1 : 0,
      duration: DURATION,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [active, progress]);

  return (
    <Animated.View
      testID={`tab-slot-${label}`}
      style={[
        styles.tab,
        {
          flexGrow: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 0],
          }),
          paddingHorizontal: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0, ACTIVE_PADDING],
          }),
        },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.lens,
          { backgroundColor: colors.primarySoft, opacity: progress },
        ]}
      />
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        testID={testID}
        onPress={(event) => {
          if (!active) setPending(label);
          onPress?.(event);
        }}
        onLongPress={onLongPress ?? undefined}
        style={({ pressed: down }) => [
          styles.press,
          down && !active && { backgroundColor: colors.surfaceAlt },
        ]}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <TabIcon
            name={icon}
            active={active}
            size={TAB_ICON_SIZE}
            inactiveColor={colors.controlText}
            activeColor={colors.primary}
            hole={lensColor(colors.primarySoft, colors.surface)}
            paper={colors.controlBg}
          />
        </View>
        <Animated.View
          testID={`tab-label-${label}`}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.labelClip,
            {
              opacity: progress,
              width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, labelWidth + spacing.sm],
              }),
            },
          ]}
        >
          <AppText
            variant="bodyStrong"
            tone="accent"
            capped
            numberOfLines={1}
            style={[styles.label, labelWidth > 0 && { width: labelWidth }]}
          >
            {label}
          </AppText>
        </Animated.View>
        {/* Measures the name once, unclipped, for the width it grows to. */}
        <View
          pointerEvents="none"
          style={styles.measure}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <AppText
            variant="bodyStrong"
            capped
            numberOfLines={1}
            onLayout={(event) =>
              setLabelWidth(Math.ceil(event.nativeEvent.layout.width))
            }
          >
            {label}
          </AppText>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tab: {
    flexBasis: 'auto',
    flexShrink: 0,
    height: TAB_HEIGHT,
    justifyContent: 'center',
    minWidth: TAB_HEIGHT + spacing.sm,
  },
  lens: {
    borderRadius: radius.pill,
  },
  press: {
    alignItems: 'center',
    alignSelf: 'stretch',
    borderRadius: radius.pill,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  labelClip: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
  label: {
    flexShrink: 0,
    marginLeft: spacing.sm,
  },
  measure: {
    left: 0,
    opacity: 0,
    position: 'absolute',
    top: 0,
  },
});
