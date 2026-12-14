import { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  type SwitchProps,
} from 'react-native';
import { useTheme } from '@/shared/theme/ThemeContext';
import { enterEasing, motion } from '@/shared/lib/motion';
import { shadows } from '@/shared/theme/designTokens';

/** The iOS switch, in points: the Android one is drawn to the same size. */
export const SWITCH_SIZE = { width: 51, height: 31, thumb: 27 } as const;
const INSET = (SWITCH_SIZE.height - SWITCH_SIZE.thumb) / 2;
const TRAVEL = SWITCH_SIZE.width - SWITCH_SIZE.thumb - INSET * 2;

/**
 * The iOS switch drawn by the app, for Android: Material's switch (thin
 * track, thumb over its edge) made the two apps look different. Same size,
 * colors and slide as iOS; the thumb glides and the track fills `primary`.
 */
function DrawnSwitch({
  value = false,
  onValueChange,
  disabled = false,
  accessibilityLabel,
  testID,
}: SwitchProps) {
  const { colors } = useTheme();
  const on = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(on, {
      toValue: value ? 1 : 0,
      duration: motion.element * 0.75,
      easing: enterEasing,
      useNativeDriver: true,
    }).start();
  }, [value, on]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      testID={testID}
      hitSlop={{ top: 7, bottom: 7, left: 4, right: 4 }}
      onPress={() => onValueChange?.(!value)}
      style={[styles.track, { backgroundColor: colors.border }]}
    >
      <Animated.View
        style={[styles.fill, { backgroundColor: colors.primary, opacity: on }]}
      />
      <Animated.View
        style={[
          styles.thumb,
          shadows.sm,
          {
            backgroundColor: colors.controlThumb,
            transform: [
              {
                translateX: on.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, TRAVEL],
                }),
              },
            ],
          },
        ]}
      />
    </Pressable>
  );
}

/**
 * The app's switch: `primary` track when on, white thumb, the iOS shape on
 * both systems. iOS keeps its own native switch; Android gets `DrawnSwitch`.
 */
export function ThemedSwitch(props: SwitchProps) {
  const { colors } = useTheme();
  if (Platform.OS === 'android') return <DrawnSwitch {...props} />;
  return <Switch trackColor={{ true: colors.primary }} {...props} />;
}

const styles = StyleSheet.create({
  track: {
    borderRadius: SWITCH_SIZE.height / 2,
    height: SWITCH_SIZE.height,
    justifyContent: 'center',
    overflow: 'visible',
    width: SWITCH_SIZE.width,
  },
  fill: {
    borderRadius: SWITCH_SIZE.height / 2,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  thumb: {
    borderRadius: SWITCH_SIZE.thumb / 2,
    height: SWITCH_SIZE.thumb,
    left: INSET,
    position: 'absolute',
    width: SWITCH_SIZE.thumb,
  },
});
