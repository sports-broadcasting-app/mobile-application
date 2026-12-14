import { Platform, StyleSheet, TouchableOpacity } from 'react-native';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { useTheme } from '@/shared/theme/ThemeContext';
import { iconSize, radius, shadows } from '@/shared/theme/designTokens';

/** The round bubble of a header button, as iOS 26 draws it. */
export const HEADER_BUTTON_SIZE = 40;

interface HeaderButtonProps {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  /** `accent` for an action (share), `primary` for navigation (back). */
  tone?: 'accent' | 'primary';
  testID?: string | undefined;
}

/**
 * An icon button of a screen header (back, share), the same on both
 * systems: iOS 26 wraps it in its glass bubble itself; Android gets a round
 * `surface` bubble with a soft shadow drawn here, so both read alike.
 */
export function HeaderButton({
  icon,
  onPress,
  accessibilityLabel,
  tone = 'accent',
  testID,
}: HeaderButtonProps) {
  const { colors } = useTheme();
  const drawn = Platform.OS === 'android';
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      // The bubble is 40 pt (the bare icon 24): the slop brings it to 44.
      hitSlop={drawn ? 2 : 10}
      style={
        drawn && [
          styles.bubble,
          shadows.sm,
          { backgroundColor: colors.surface },
        ]
      }
      onPress={onPress}
    >
      <Icon
        name={icon}
        size={iconSize.lg}
        color={tone === 'accent' ? colors.primary : colors.textPrimary}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bubble: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: HEADER_BUTTON_SIZE,
    justifyContent: 'center',
    width: HEADER_BUTTON_SIZE,
  },
});
