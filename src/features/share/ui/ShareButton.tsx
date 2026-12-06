import { TouchableOpacity } from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import { SHARE_ICON } from '@/shared/ui/shareIcon';
import { useTheme } from '@/shared/theme/ThemeContext';
import { iconSize } from '@/shared/theme/designTokens';
import { shareMessage } from '../api/share';

/**
 * A share icon for a screen header: builds the message when tapped, so it
 * is never stale.
 */
export function ShareButton({
  message,
  accessibilityLabel,
  testID,
}: {
  message: () => string;
  accessibilityLabel: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      // The icon is drawn at 24 pt; the slop brings its target to 44.
      hitSlop={10}
      onPress={() => {
        shareMessage(message()).catch(() => {});
      }}
    >
      <Icon name={SHARE_ICON} size={iconSize.lg} color={colors.primary} />
    </TouchableOpacity>
  );
}
