import { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { useTheme } from '@/shared/theme/ThemeContext';
import { enterEasing, motion } from '@/shared/lib/motion';
import {
  iconSize,
  radius,
  spacing,
  touchTarget,
  typography,
} from '@/shared/theme/designTokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** How far a pressed button sinks. */
export const PRESSED_SCALE = 0.96;

interface ButtonProps {
  label: string;
  onPress?: () => void;
  /**
   * primary: the one main action (filled). secondary: an alternative
   * (outlined). plain: dismissals such as "Cancelar" (text only).
   */
  variant?: 'primary' | 'secondary' | 'plain';
  icon?: IconName | undefined;
  disabled?: boolean;
  /** Working on it ("Abrindo o Globoplay…"): a spinner in place of the icon. */
  busy?: boolean | undefined;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * The app's button: one height, radius and press feedback everywhere. It
 * sinks under the finger and springs back, so the tap is felt before what
 * it does shows.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  busy = false,
  style,
  testID,
}: ButtonProps) {
  const { colors } = useTheme();
  const press = useRef(new Animated.Value(0)).current;

  const sink = (toValue: number) =>
    Animated.timing(press, {
      toValue,
      duration: toValue ? motion.micro / 2 : motion.micro,
      easing: enterEasing,
      useNativeDriver: true,
    }).start();

  const fill =
    variant === 'primary'
      ? { backgroundColor: disabled ? colors.surfaceAlt : colors.primary }
      : variant === 'secondary'
        ? { borderColor: colors.border, borderWidth: 1 }
        : null;
  const textColor = disabled
    ? colors.textSecondary
    : variant === 'primary'
      ? colors.onPrimary
      : variant === 'secondary'
        ? colors.textPrimary
        : colors.textSecondary;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      testID={testID}
      onPress={onPress}
      onPressIn={() => sink(1)}
      onPressOut={() => sink(0)}
      style={[
        styles.button,
        fill,
        {
          opacity: press.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 0.85],
          }),
          transform: [
            {
              scale: press.interpolate({
                inputRange: [0, 1],
                outputRange: [1, PRESSED_SCALE],
              }),
            },
          ],
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator
          size="small"
          color={textColor}
          testID={testID ? `${testID}-busy` : undefined}
        />
      ) : (
        icon && <Icon name={icon} size={iconSize.md} color={textColor} />
      )}
      <AppText
        style={[
          styles.label,
          variant === 'primary' ? styles.strong : styles.regular,
          { color: textColor },
        ]}
      >
        {label}
      </AppText>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: touchTarget + spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  label: {
    fontSize: typography.size.md,
    textAlign: 'center',
  },
  strong: {
    fontWeight: typography.weight.bold,
  },
  regular: {
    fontWeight: typography.weight.semibold,
  },
});
