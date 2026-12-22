import { useMemo, useState } from 'react';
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
import { CompetitionChips } from '@/entities/competition/ui/CompetitionChips';
import { Card } from '@/shared/ui/Card';
import { StandingsList } from './StandingsList';
import { RankingsList } from './RankingsList';
import { PhaseTabs } from './PhaseTabs';
import { KnockoutList } from './KnockoutList';
import { defaultPhase } from '../lib/knockout';
import { useCompetition } from '@/entities/competition/model/CompetitionContext';
import { useSeasonCompetitions } from '@/entities/competition/model/useSeasonCompetitions';
import { useFavorites } from '@/entities/team/model/FavoritesContext';
import { useSync } from '@/shared/api/sync/SyncContext';
import { useTheme } from '@/shared/theme/ThemeContext';
import {
  useCompetitionMatches,
  useHasTransfers,
  usePhases,
  useRankings,
  useStandings,
  useTeamsById,
} from '@/shared/api/queries';
import {
  getCompetition,
  isCompetitionSlug,
  STANDINGS_TABLE,
} from '@/shared/config/competitions';
import { iconSize, spacing, typography } from '@/shared/theme/designTokens';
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
  const { data: standings } = useStandings(competition);
  const { data: rankings } = useRankings(competition);
  const hasTransfers = useHasTransfers(competition);
  const router = useRouter();
  const { sport, name, cuts, season } = getCompetition(competition);
  const openTransfers = () =>
    router.push({ pathname: '/transferencias', params: { competition } });

  // Cups and state championships: one tab per phase, opening on the one
  // being played. The pick is kept per competition.
  const { data: phases = [] } = usePhases(competition);
  const [picked, setPicked] = useState<{
    competition: string;
    slug: string;
  } | null>(null);
  const phase =
    phases.find(
      (item) =>
        picked?.competition === competition && item.slug === picked.slug,
    ) ?? defaultPhase(phases);
  const { data: matches } = useCompetitionMatches(
    competition,
    phase?.kind === 'knockout',
  );
  const matchesById = useMemo(
    () => new Map((matches ?? []).map((match) => [match.id, match])),
    [matches],
  );
  const phaseStandings = useMemo(
    () =>
      phase
        ? (standings ?? []).filter((row) => row.phase === phase.slug)
        : (standings ?? []),
    [standings, phase],
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* The tab already says Classificação: the title names the table. */}
      <View style={styles.header}>
        <View style={styles.heading}>
          <AppText
            variant="screenTitle"
            // Screen titles are already large; uncapped they broke mid-word.
            capped
            // Smaller than other screen titles: "Superliga Masculina" and
            // "Campeonato Italiano" fit, a longer name takes a second line.
            numberOfLines={2}
            style={styles.title}
          >
            {name}
          </AppText>
          {/* Which season the table is: a new one starts all at zero. */}
          {season ? (
            <AppText variant="meta" tone="secondary" testID="standings-season">
              {`Temporada ${season}`}
            </AppText>
          ) : null}
        </View>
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
      <CompetitionChips
        value={competition}
        onChange={(value) => {
          if (isCompetitionSlug(value)) setCompetition(value);
        }}
        sports={followedSports}
        competitionsOf={followedIn}
      />
      {phase && phases.length > 1 ? (
        <PhaseTabs
          key={competition}
          phases={phases}
          selected={phase.slug}
          onSelect={(slug) => setPicked({ competition, slug })}
        />
      ) : null}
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
        ) : phase?.kind === 'knockout' ? (
          <KnockoutList
            key={`${competition}-${phase.slug}`}
            phase={phase}
            matchesById={matchesById}
            teamsById={teamsById}
            isFavorite={isFavorite}
            onOpenMatch={(id) => router.push(`/match/${id}`)}
          />
        ) : phase && phaseStandings.length === 0 ? (
          <AppText
            variant="body"
            tone="secondary"
            testID="phase-table-empty"
            style={styles.unavailable}
          >
            A tabela desta fase sai quando ela começar.
          </AppText>
        ) : (
          <Card style={styles.table}>
            <StandingsList
              sport={sport}
              standings={phaseStandings}
              teamsById={teamsById}
              isFavorite={isFavorite}
              cuts={phase ? (phase.cuts ?? []) : cuts}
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
  heading: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    fontSize: typography.size.xxl,
    lineHeight: 30,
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
