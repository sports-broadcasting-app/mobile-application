import { useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Icon } from '@/shared/ui/Icon';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AdBanner } from '@/features/ads/ui/AdBanner';
import { AppText } from '@/shared/ui/AppText';
import { CompetitionsSheet } from '@/features/follow-competitions/ui/CompetitionsSheet';
import { AgendaList } from './AgendaList';
import { DateSwitcher } from './DateSwitcher';
import { useDayTransition } from '../model/useDayTransition';
import { GrandPrixCard } from './GrandPrixCard';
import { IconButton } from '@/shared/ui/IconButton';
import { MatchCard } from './MatchCard';
import { NewsCard } from '@/features/follow-competitions/ui/NewsCard';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { ViewToggle } from './ViewToggle';
import { WatchSheet } from '@/features/watch-match/ui/WatchSheet';
import { shareMessage } from '@/features/share/api/share';
import { matchShareMessage } from '@/features/share/lib/shareText';
import { SegmentedChips } from '@/shared/ui/SegmentedChips';
import { useCompetition } from '@/entities/competition/model/CompetitionContext';
import { useSeasonCompetitions } from '@/entities/competition/model/useSeasonCompetitions';
import { useSync } from '@/shared/api/sync/SyncContext';
import { useTheme } from '@/shared/theme/ThemeContext';
import { useHomeDay } from '../model/useHomeDay';
import { useHomeView } from '../model/useHomeView';
import { buildAgenda } from '../lib/agenda';
import { useNextSessions, useTeamsById } from '@/shared/api/queries';
import { Match } from '@/shared/api/snapshot';
import { getCompetition } from '@/shared/config/competitions';
import {
  formatRelativeSync,
  formatTime,
  getDayBounds,
} from '@/shared/lib/date';
import {
  chipRow,
  describeNext,
  onlySessions,
  scopeOf,
  sectionDetail,
} from '../lib/home';
import { groupByGrandPrix } from '@/entities/session/lib/sessions';
import { iconSize, radius, spacing } from '@/shared/theme/designTokens';
import { useTabBarSpace } from '@/shared/ui/GlassTabBar';

/**
 * Jogos: a day of the week strip, filtered by sport or competition. The
 * rules (sections, chips, titles) live in utils/home.ts and the day's data in
 * useHomeDay; this file draws them.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const tabBarSpace = useTabBarSpace();
  const { lastSyncAt, refreshing, refreshFailed, refresh } = useSync();
  const teamsById = useTeamsById();
  const [offset, setOffset] = useState(0);
  const { setFilter, news, answerNews } = useCompetition();
  // Only competitions in season: a finished one leaves until the next.
  const { filter, followed, followedSports, followedIn } =
    useSeasonCompetitions();
  const [editing, setEditing] = useState(false);
  // Match whose "where to watch" sheet is open; null keeps it closed.
  const [selected, setSelected] = useState<Match | null>(null);

  const today = new Date();
  const scope = useMemo(
    () => scopeOf(filter, followed, followedIn),
    [filter, followed, followedIn],
  );
  const { sections, isEmpty, isFavoriteMatch } = useHomeDay(
    today,
    offset,
    filter,
    scope,
  );
  const chips = chipRow(filter, followedSports, followedIn);
  // The splash on a day change: the list comes in from behind, as the date.
  const transition = useDayTransition(offset);
  const listMotion = {
    opacity: transition.progress.interpolate({
      inputRange: [0, 0.2, 0.75, 1],
      outputRange: [0, 0, 1, 1],
    }),
    transform: [
      {
        translateX: transition.progress.interpolate({
          inputRange: [0, 0.2, 1],
          outputRange: [
            -24 * transition.direction,
            -24 * transition.direction,
            0,
          ],
          easing: Easing.out(Easing.cubic),
        }),
      },
    ],
  };
  const [view, setView] = useHomeView();
  const now = Date.now();
  const agenda = useMemo(
    () => buildAgenda(sections, now, offset === 0),
    // `now` moves every render; the agenda follows the data and the day.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sections, offset],
  );

  const [newCompetition] = news;
  // From the start of today: a stable query key all day long.
  const { data: newSessions } = useNextSessions(
    getDayBounds(today).start,
    newCompetition ? [newCompetition] : [],
    Boolean(newCompetition),
    12,
  );

  const openGrandPrix = (grandPrixId: string) =>
    router.push(`/grand-prix/${grandPrixId}`);

  const teamsOf = (match: Match) => {
    const homeTeam = teamsById.get(match.homeTeamId);
    const awayTeam = teamsById.get(match.awayTeamId);
    return homeTeam && awayTeam ? { homeTeam, awayTeam } : null;
  };

  const renderMatch = (match: Match, inMine: boolean) => {
    const teams = teamsOf(match);
    return teams ? (
      <MatchCard
        key={match.id}
        match={match}
        {...teams}
        favorite={isFavoriteMatch(match)}
        // Section headers and the title already name the competition,
        // except in "Seus times", which mixes them.
        showCompetition={inMine}
        onPress={() => setSelected(match)}
      />
    ) : null;
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* The tab already says Jogos: the day is the heading, on the left
          with its arrows; the list style on the right. */}
      <View style={styles.header}>
        <View style={styles.headerDay}>
          <DateSwitcher
            today={today}
            offset={offset}
            onChange={setOffset}
            transition={transition}
          />
          <AppText
            variant="caption"
            tone="secondary"
            style={styles.synced}
            numberOfLines={1}
          >
            {refreshFailed
              ? 'Sem conexão: mostrando dados salvos'
              : lastSyncAt !== null
                ? formatRelativeSync(lastSyncAt, Date.now())
                : ''}
          </AppText>
        </View>
        <ViewToggle value={view} onChange={setView} />
      </View>

      <SegmentedChips
        // A new row starts scrolled to its beginning, back chip in view.
        key={chips.split ? chips.sport : 'sports'}
        options={chips.options}
        selected={filter}
        onSelect={(value) => setFilter(chips.pick(value))}
        scrollable
        leading={
          chips.split && (
            <IconButton
              icon="chevron-left"
              size="chip"
              accessibilityLabel="Voltar para todos os esportes"
              testID="chips-back"
              onPress={() => setFilter('todos')}
            />
          )
        }
        trailing={
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Editar esportes e competições"
            testID="edit-competitions"
            hitSlop={{ top: 4, bottom: 4 }}
            style={[styles.editChip, { borderColor: colors.primary }]}
            onPress={() => setEditing(true)}
          >
            <Icon
              name="tune-variant"
              size={iconSize.sm}
              color={colors.primary}
            />
            <AppText variant="bodyStrong" tone="accent" capped>
              Editar
            </AppText>
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}
        // The content runs under the floating glass tab bar.
        scrollIndicatorInsets={{ bottom: tabBarSpace }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.primary}
          />
        }
      >
        {newCompetition && (
          <NewsCard
            competition={newCompetition}
            next={describeNext(newSessions ?? [])}
            onFollow={() => answerNews(newCompetition, true)}
            onDismiss={() => answerNews(newCompetition, false)}
          />
        )}

        <Animated.View style={listMotion}>
          {view === 'agenda' ? (
            <AgendaList
              agenda={agenda}
              teamsById={teamsById}
              isFavoriteMatch={isFavoriteMatch}
              nowLabel={formatTime(new Date(now).toISOString())}
              onMatch={setSelected}
              onSession={(session) => openGrandPrix(session.grandPrixId)}
            />
          ) : (
            sections.map((section) => (
              <View key={section.key}>
                {section.title !== '' && (
                  <SectionHeader
                    title={section.title}
                    testID={`section-${section.key}`}
                    style={styles.sectionHeader}
                    icon={
                      section.favorite ? (
                        <Icon
                          name="star"
                          size={iconSize.sm}
                          color={colors.primary}
                        />
                      ) : undefined
                    }
                    detail={sectionDetail(section)}
                  />
                )}
                {section.matches.map((match) =>
                  renderMatch(match, Boolean(section.favorite)),
                )}
                {groupByGrandPrix(section.sessions).map((group) => (
                  <GrandPrixCard
                    key={group.grandPrixId}
                    grandPrix={group.grandPrix}
                    circuit={group.circuit}
                    sessions={group.sessions}
                    onPress={() => openGrandPrix(group.grandPrixId)}
                  />
                ))}
              </View>
            ))
          )}
          {isEmpty && (
            <AppText variant="body" tone="secondary" style={styles.empty}>
              {onlySessions(scope)
                ? 'Nenhuma sessão neste dia'
                : 'Nenhum jogo neste dia'}
            </AppText>
          )}
        </Animated.View>

        <AdBanner />
      </ScrollView>

      <WatchSheet
        match={selected}
        homeTeam={selected ? teamsById.get(selected.homeTeamId) : undefined}
        awayTeam={selected ? teamsById.get(selected.awayTeamId) : undefined}
        onClose={() => setSelected(null)}
        onDetails={(match) => {
          setSelected(null);
          router.push(`/match/${match.id}`);
        }}
        onShare={(match) => {
          const teams = teamsOf(match);
          if (!teams) return;
          shareMessage(
            matchShareMessage(
              match,
              teams.homeTeam,
              teams.awayTeam,
              getCompetition(match.competition).name,
            ),
          ).catch(() => {});
        }}
      />
      <CompetitionsSheet visible={editing} onClose={() => setEditing(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    paddingTop: spacing.md,
  },
  headerDay: {
    alignItems: 'flex-start',
    flexShrink: 1,
  },
  synced: {
    paddingLeft: spacing.sm,
  },
  content: {
    flexGrow: 1,
    paddingBottom: spacing.xxxl,
  },
  sectionHeader: {
    paddingBottom: spacing.xs,
    paddingTop: spacing.md,
  },
  editChip: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderStyle: 'dashed',
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  empty: {
    paddingVertical: spacing.lg,
    textAlign: 'center',
  },
});
