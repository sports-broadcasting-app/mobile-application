import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { IconTile } from '@/shared/ui/IconTile';
import { useTheme } from '@/shared/theme/ThemeContext';
import { iconSize, spacing, touchTarget } from '@/shared/theme/designTokens';
import { shareMessage } from '../api/share';
import { APP_SHARE_MESSAGE } from '../lib/shareText';
import { SHARE_ICON } from '@/shared/ui/shareIcon';

/** The Configurações line that shares the app's link. */
export function ShareAppRow() {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Compartilhar o Onde Passa"
      testID="share-app"
      style={styles.row}
      onPress={() => {
        shareMessage(APP_SHARE_MESSAGE).catch(() => {});
      }}
    >
      <IconTile size={34}>
        <Icon name={SHARE_ICON} size={iconSize.md} color={colors.primary} />
      </IconTile>
      <View style={styles.text}>
        <AppText variant="label">Compartilhar o Onde Passa</AppText>
        <AppText variant="caption" tone="secondary">
          Mande o link para quem vive perguntando onde passa o jogo
        </AppText>
      </View>
      <Icon
        name="chevron-right"
        size={iconSize.md}
        color={colors.textTertiary}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: touchTarget + 4,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
