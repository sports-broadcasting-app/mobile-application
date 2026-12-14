import { HeaderButton } from '@/shared/ui/HeaderButton';
import { SHARE_ICON } from '@/shared/ui/shareIcon';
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
  return (
    <HeaderButton
      icon={SHARE_ICON}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      onPress={() => {
        shareMessage(message()).catch(() => {});
      }}
    />
  );
}
