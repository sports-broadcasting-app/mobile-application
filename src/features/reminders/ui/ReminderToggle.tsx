import { useState } from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import * as Linking from 'expo-linking';
import { useCompetition } from '@/entities/competition/model/CompetitionContext';
import { useFavorites } from '@/entities/team/model/FavoritesContext';
import { useNotifications } from '../model/NotificationsContext';
import { AppText } from '@/shared/ui/AppText';
import { SwitchRow } from '@/shared/ui/SwitchRow';
import { promptExactAlarms } from '../lib/exactAlarmPrompt';
import { ReminderBell } from './ReminderBell';
import { REMINDER_LEAD_MINUTES } from '../lib/reminders';
import { spacing } from '@/shared/theme/designTokens';

/**
 * The in-app switch for the match reminders, behind the bell. The detail is
 * short: which teams and F1 sessions it covers is the list right below.
 */
export function ReminderToggle() {
  const { favorites } = useFavorites();
  const { enabled, setEnabled, exactAlarms, requestExactAlarms } =
    useNotifications();
  const { followed } = useCompetition();
  const hasFavorite = Object.keys(favorites).length > 0;
  const followsF1 = followed.includes('f1');
  const hasSomething = hasFavorite || followsF1;
  // The bell rings only after a flip of the switch, not as the stored
  // choice loads.
  const [touched, setTouched] = useState(false);

  const onChange = async (next: boolean) => {
    setTouched(true);
    const done = await setEnabled(next);
    if (done) {
      if (next && !exactAlarms) await promptExactAlarms(requestExactAlarms);
      return;
    }
    Alert.alert(
      'Notificações bloqueadas',
      'Para receber os avisos, libere as notificações do Onde Passa nos ajustes do aparelho.',
      [
        { text: 'Agora não', style: 'cancel' },
        {
          text: 'Abrir ajustes',
          onPress: () => {
            Linking.openSettings().catch(() => {});
          },
        },
      ],
    );
  };

  return (
    <View>
      <SwitchRow
        label="Avisar antes dos jogos"
        labelVariant="bodyStrong"
        detail={
          hasSomething
            ? `${REMINDER_LEAD_MINUTES} min antes, com o canal`
            : 'Escolha um time para receber avisos'
        }
        leading={<ReminderBell on={enabled} animate={touched} />}
        value={enabled}
        onValueChange={onChange}
        accessibilityLabel="Avisar antes dos jogos"
        testID="reminder-switch"
        style={styles.row}
        textStyle={styles.text}
      />

      {enabled && !exactAlarms && (
        <TouchableOpacity
          accessibilityRole="button"
          testID="exact-alarms-notice"
          style={styles.notice}
          onPress={() => {
            requestExactAlarms().catch(() => {});
          }}
        >
          <AppText variant="caption" tone="secondary">
            Os avisos podem atrasar.{' '}
            <AppText variant="captionStrong" tone="accent">
              Permitir alarmes e lembretes
            </AppText>
          </AppText>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  text: {
    gap: spacing.xs,
  },
  notice: {
    paddingBottom: spacing.md,
    // Under the text, past the 34 pt bell and the row's gap.
    paddingLeft: spacing.lg + 34 + spacing.md,
    paddingRight: spacing.lg,
  },
});
