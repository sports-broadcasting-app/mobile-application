import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppearancePicker } from '@/features/choose-theme/ui/AppearancePicker';
import { ShareAppRow } from '@/features/share/ui/ShareAppRow';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { ReminderToggle } from '@/features/reminders/ui/ReminderToggle';
import { SportToggleRow } from '@/shared/ui/SportToggleRow';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SessionRemindersSheet } from '@/features/reminders/ui/SessionRemindersSheet';
import { TeamSheet } from '@/features/pick-team/ui/TeamSheet';
import {
  competitionsOfSport,
  useFollowToggles,
} from '@/features/follow-competitions/model/useFollowToggles';
import { REMINDER_KINDS } from '@/entities/session/lib/sessions';
import { useFavorites } from '@/entities/team/model/FavoritesContext';
import { useNotifications } from '@/features/reminders/model/NotificationsContext';
import { useTheme } from '@/shared/theme/ThemeContext';
import { useTeamsById } from '@/shared/api/queries';
import { CompetitionSlug, Team } from '@/shared/api/snapshot';
import { getTeamName } from '@/shared/lib/teamName';
import { promptExactAlarms } from '@/features/reminders/lib/exactAlarmPrompt';
import { getCompetition, SPORTS } from '@/shared/config/competitions';
import { spacing } from '@/shared/theme/designTokens';
import { useTabBarSpace } from '@/shared/ui/GlassTabBar';
import { CompetitionRow, ValueRow, type RowValue } from './SettingsRows';

/** Asked once: the first team is when reminders start to make sense. */
export const REMINDERS_OFFERED_KEY = '@reminders_offered';

export default function SettingsScreen() {
  const { colors } = useTheme();
  const tabBarSpace = useTabBarSpace();
  const {
    followed,
    sportOn,
    sportLocked,
    competitionLocked,
    setSport,
    setCompetitionFollowed,
  } = useFollowToggles();
  const { favorites } = useFavorites();
  const {
    supported: notificationsSupported,
    enabled,
    setEnabled,
    exactAlarms,
    requestExactAlarms,
    sessionKinds,
  } = useNotifications();
  const teamsById = useTeamsById();
  const [picking, setPicking] = useState<CompetitionSlug | null>(null);
  const [editingKinds, setEditingKinds] = useState(false);

  const offerReminders = async (team: Team) => {
    if (!notificationsSupported || enabled) return;
    const offered = await AsyncStorage.getItem(REMINDERS_OFFERED_KEY).catch(
      () => null,
    );
    if (offered) return;
    AsyncStorage.setItem(REMINDERS_OFFERED_KEY, 'true').catch(() => {});
    Alert.alert(
      'Avisar antes dos jogos?',
      `Mandamos uma notificação 30 minutos antes de cada jogo do ${getTeamName(team.name)}, com o canal que vai transmitir.`,
      [
        { text: 'Agora não', style: 'cancel' },
        {
          text: 'Ativar avisos',
          onPress: () => {
            setEnabled(true)
              .then(async (granted) => {
                if (granted && !exactAlarms) {
                  await promptExactAlarms(requestExactAlarms);
                }
              })
              .catch(() => {});
          },
        },
      ],
    );
  };

  /** Your team in a competition, or "Escolher" while there is none. */
  const teamValue = (slug: CompetitionSlug, name: string): RowValue => {
    const teamId = favorites[slug];
    const team = teamId ? teamsById.get(teamId) : undefined;
    const onPress = () => setPicking(slug);
    const testID = `pick-team-${slug}`;
    return team
      ? {
          text: getTeamName(team.name),
          accessibilityLabel: `Seu time em ${name}: ${getTeamName(team.name)}. Trocar`,
          testID,
          onPress,
        }
      : {
          text: 'Escolher',
          isAction: true,
          accessibilityLabel: `Escolher seu time em ${name}`,
          testID,
          onPress,
        };
  };

  // Formula 1 has no team to follow: its reminders go by kind of session.
  const kindsLabel =
    sessionKinds.length === 0
      ? 'nenhum'
      : REMINDER_KINDS.filter(({ kind }) => sessionKinds.includes(kind))
          .map(({ label }) => label)
          .join(', ');
  const reminderKindsValue = (name: string): RowValue | null =>
    notificationsSupported
      ? {
          text: kindsLabel,
          icon: 'bell-outline',
          accessibilityLabel: `Avisos de ${name}: ${kindsLabel}. Alterar`,
          testID: 'session-reminders',
          onPress: () => setEditingKinds(true),
        }
      : null;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
        // The content runs under the floating glass tab bar.
        scrollIndicatorInsets={{ bottom: tabBarSpace }}
      >
        {/* Screen titles are already large; uncapped they broke mid-word. */}
        <AppText variant="screenTitle" capped style={styles.title}>
          Configurações
        </AppText>

        {notificationsSupported && (
          <>
            <SectionHeader title="Notificações" style={styles.sectionHeader} />
            <Card style={styles.group}>
              <ReminderToggle />
            </Card>
          </>
        )}

        <SectionHeader
          title="Esportes e competições"
          style={styles.sectionHeader}
        />
        {/* One card, one line per sport and per competition: the value of
            a competition (your team, the F1 reminders) sits at the end of
            its line, as in the system settings. */}
        <Card style={[styles.group, styles.sports]}>
          {SPORTS.filter(
            ({ sport }) => competitionsOfSport(sport).length > 0,
          ).map(({ sport, name, listsCompetitions }, index) => {
            const own = competitionsOfSport(sport);
            const on = sportOn(sport);
            return (
              <View
                key={sport}
                style={
                  index > 0 && [
                    styles.sportDivider,
                    { borderTopColor: colors.border },
                  ]
                }
              >
                <SportToggleRow
                  sport={sport}
                  name={name}
                  on={on}
                  locked={sportLocked(sport)}
                  onChange={(next) => setSport(sport, next)}
                  accessibilityLabel={`Acompanhar ${name}`}
                  compact
                />
                {on &&
                  own.map((slug) => {
                    const info = getCompetition(slug);
                    const checked = followed.includes(slug);
                    const value =
                      info.sport === 'automobilismo'
                        ? reminderKindsValue(info.name)
                        : teamValue(slug, info.name);
                    if (own.length > 1 || listsCompetitions) {
                      return (
                        <CompetitionRow
                          key={slug}
                          label={info.name}
                          checked={checked}
                          locked={checked && competitionLocked(slug)}
                          onToggle={(next) =>
                            setCompetitionFollowed(slug, next)
                          }
                          value={value}
                          testID={`follow-${slug}`}
                        />
                      );
                    }
                    // One league is the sport (NBA, NFL): only its value.
                    return checked && value ? (
                      <ValueRow key={slug} label="Seu time" value={value} />
                    ) : null;
                  })}
              </View>
            );
          })}
        </Card>

        <SectionHeader title="Aparência" style={styles.sectionHeader} />
        <AppearancePicker />

        <SectionHeader title="Onde Passa" style={styles.sectionHeader} />
        <Card style={styles.group}>
          <ShareAppRow />
        </Card>
      </ScrollView>

      <SessionRemindersSheet
        visible={editingKinds}
        onClose={() => setEditingKinds(false)}
      />
      <TeamSheet
        competition={picking}
        onClose={() => setPicking(null)}
        onPicked={(_competition, team) => {
          offerReminders(team).catch(() => {});
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingBottom: spacing.xxxl,
  },
  title: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  sectionHeader: {
    paddingTop: spacing.xl,
  },
  group: {
    marginHorizontal: spacing.lg,
  },
  sports: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  sportDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
