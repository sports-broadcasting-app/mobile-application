import { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AdBanner } from '@/features/ads/ui/AdBanner';
import { SegmentedChips } from '@/shared/ui/SegmentedChips';
import { Card } from '@/shared/ui/Card';
import { StandingsList } from './StandingsList';
import { RankingsList } from './RankingsList';
import { useCompetition } from '@/entities/competition/model/CompetitionContext';
import { useSeasonCompetitions } from '@/entities/competition/model/useSeasonCompetitions';
import { IconButton } from '@/shared/ui/IconButton';
import { standingsChipRow } from '../lib/standingsChips';
import { useFavorites } from '@/entities/team/model/FavoritesContext';
import { useSync } from '@/shared/api/sync/SyncContext';
import { useTheme } from '@/shared/theme/ThemeContext';
import {
  useHasTransfers,
  useRankings,
  useStandings,
  useTeamsById,
} from '@/shared/api/queries';
import { getCompetition, STANDINGS_TABLE } from '@/shared/config/competitions';
import { iconSize, spacing } from '@/shared/theme/designTokens';
import { useTabBarSpace } from '@/shared/ui/GlassTabBar';

export default function StandingsScreen() {
  const { colors } = useTheme();
  const tabBarSpace = useTabBarSpace();
  const { refreshing, refresh } = useSync();
  const { isFavorite } = useFavorites();
  const teamsById = useTeamsById();
  const { setCompetition } = useCompetition();
  // Only competitions in season: a finished one leaves until the next.
  const { competition, followedSports, followedIn } = useSeasonCompetitions();
  const [open, setOpen] = useState(false);
  const chips = standingsChipRow(competition, open, followedSports, followedIn);
  const { data: standings } = useStandings(competition);
  const { data: rankings } = useRankings(competition);
  const hasTransfers = useHasTransfers(competition);
  const router = useRouter();
  const { sport, name, cuts } = getCompetition(competition);
  const openTransfers = () =>
    router.push({ pathname: '/transferencias', params: { competition } });

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* The tab already says Classificação: the title names the table. */}
      <View style={styles.header}>
        <AppText
          variant="screenTitle"
          // Screen titles are already large; uncapped they broke mid-word.
          capped
          numberOfLines={1}
          style={styles.title}
        >
          {name}
        </AppText>
        {hasTransfers && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Transferências da temporada"
            testID="open-transfers"
            hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
            style={styles.transfers}
            onPress={openTransfers}
          >
            <Icon
              name="swap-horizontal"
              size={iconSize.sm}
              color={colors.primary}
            />
            <AppText variant="captionStrong" tone="accent" capped>
              Transferências
            </AppText>
          </TouchableOpacity>
        )}
      </View>
      <SegmentedChips
        // A new row starts scrolled to its beginning, back chip in view.
        key={chips.split ? chips.sport : 'sports'}
        options={chips.options}
        selected={chips.selected}
        onSelect={(value) => {
          const next = chips.pick(value);
          setCompetition(next.competition);
          setOpen(next.open);
        }}
        scrollable
        leading={
          chips.split && (
            <IconButton
              icon="chevron-left"
              size="chip"
              accessibilityLabel="Voltar para todos os esportes"
              testID="standings-chips-back"
              onPress={() => setOpen(false)}
            />
          )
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
        {STANDINGS_TABLE[sport].length === 0 && rankings?.length ? (
          // Motorsport: drivers and teams, not clubs.
          <RankingsList key={competition} rankings={rankings} />
        ) : STANDINGS_TABLE[sport].length === 0 ? (
          <AppText
            variant="body"
            tone="secondary"
            testID="standings-unavailable"
            style={styles.unavailable}
          >
            {`A classificação da ${name} ainda não está no app. O calendário e onde passa cada sessão estão em Jogos.`}
          </AppText>
        ) : (
          <Card style={styles.table}>
            <StandingsList
              sport={sport}
              standings={standings ?? []}
              teamsById={teamsById}
              isFavorite={isFavorite}
              cuts={cuts}
            />
          </Card>
        )}
        <AdBanner />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  title: {
    flex: 1,
  },
  content: {
    // Lets the ad banner sit right above the tab bar on a short table.
    flexGrow: 1,
    paddingBottom: spacing.xxxl,
  },
  transfers: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  table: {
    marginHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  unavailable: {
    lineHeight: 20,
    padding: spacing.lg,
    textAlign: 'center',
  },
});
