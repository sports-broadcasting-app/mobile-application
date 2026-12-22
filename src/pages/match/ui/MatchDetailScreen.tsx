import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { AppText } from '@/shared/ui/AppText';
import { ChannelButtons } from '@/entities/broadcast/ui/ChannelButtons';
import { ShareButton } from '@/features/share/ui/ShareButton';
import { matchShareMessage } from '@/features/share/lib/shareText';
import { MatchTimeline } from './MatchTimeline';
import { PeriodScoreboard } from './PeriodScoreboard';
import { TeamCircle } from '@/entities/team/ui/TeamCircle';
import { useFavorites } from '@/entities/team/model/FavoritesContext';
import { FavoriteStar } from '@/features/pick-team/ui/FavoriteStar';
import { EnterMotion } from '@/shared/ui/EnterMotion';
import { LiveBadge } from '@/shared/ui/LiveBadge';
import { RollingScore } from '@/entities/match/ui/RollingScore';
import { GoalCelebration } from '@/entities/match/ui/GoalCelebration';
import { useScoreChange } from '@/entities/match/model/useScoreChange';
import { goalLabel } from '@/entities/match/lib/goalLabel';
import { successFeedback } from '@/shared/lib/haptics';
import { staggerDelay } from '@/shared/lib/motion';
import { useTheme } from '@/shared/theme/ThemeContext';
import { useMatch, useTeamsById } from '@/shared/api/queries';
import { Team } from '@/shared/api/snapshot';
import { formatMatchDate } from '@/shared/lib/date';
import { getCompetition } from '@/shared/config/competitions';
import {
  goalsByPeriod,
  periodName,
  periodShortName,
} from '@/entities/match/lib/matchEvents';
import { quarterColumns } from '../lib/periods';
import { formatRound } from '@/entities/match/lib/roundLabel';
import { getTeamName } from '@/shared/lib/teamName';
import { radius, spacing, typography } from '@/shared/theme/designTokens';

/**
 * A block of the detail with its centered title. The blocks come in one
 * after the other under the score (`order`).
 */
function Section({
  title,
  order,
  children,
}: {
  title: string;
  order: number;
  children: ReactNode;
}) {
  return (
    <EnterMotion delay={staggerDelay(order + 2)} style={styles.section}>
      <AppText variant="labelStrong" style={styles.centered}>
        {title}
      </AppText>
      {children}
    </EnterMotion>
  );
}

function TeamColumn({
  team,
  favorite,
  onFavorite,
}: {
  team: Team;
  favorite: boolean;
  onFavorite: (active: boolean) => void;
}) {
  const name = getTeamName(team.name);
  return (
    <View style={styles.team}>
      <TeamCircle team={team} />
      <AppText variant="bodyStrong" style={styles.centered}>
        {name}
      </AppText>
      <FavoriteStar
        active={favorite}
        onChange={onFavorite}
        teamName={name}
        testID={`favorite-${team.id}`}
      />
    </View>
  );
}

/** Secondary centered text: date, venue, "nothing here" lines. */
function Info({ children }: { children: ReactNode }) {
  return (
    <AppText tone="secondary" style={styles.centered}>
      {children}
    </AppText>
  );
}

export default function MatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const teamsById = useTeamsById();
  const { data: match, isLoading } = useMatch(id);
  const { favorites, setFavorite, isFavorite } = useFavorites();
  // A goal while the detail is open: the number rolls and a tag pops; the
  // user's team scoring also gets confetti and a haptic.
  const change = useScoreChange(
    match?.homeScore ?? null,
    match?.awayScore ?? null,
  );
  const label =
    change && match
      ? goalLabel(
          getCompetition(match.competition).sport,
          change.home + change.away,
        )
      : null;
  const ours =
    change !== null && match
      ? (change.home > 0 && isFavorite(match.homeTeamId)) ||
        (change.away > 0 && isFavorite(match.awayTeamId))
      : false;
  useEffect(() => {
    if (label && ours) successFeedback();
    // Once per goal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [change?.key]);
  // The team just made favorite here, for the line under the teams.
  const [picked, setPicked] = useState<string | null>(null);

  const homeTeam = match ? teamsById.get(match.homeTeamId) : undefined;
  const awayTeam = match ? teamsById.get(match.awayTeamId) : undefined;

  if (!match || !homeTeam || !awayTeam) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Jogo' }} />
        {!isLoading && <AppText tone="secondary">Jogo não encontrado</AppText>}
      </View>
    );
  }

  const hasResult = match.homeScore !== null && match.awayScore !== null;
  const hasStarted = match.status === 'live' || match.status === 'finished';
  const place = [match.venue, match.city].filter(Boolean).join(' - ');
  const events = match.events;
  // A live game has no final score yet: the last column is the running total.
  const totalLabel = match.status === 'live' ? 'Total' : 'Final';
  const competitionName = getCompetition(match.competition).name;
  const favoriteId = favorites[match.competition];
  const pickedTeam = [homeTeam, awayTeam].find(
    (team) => team.id === picked && team.id === favoriteId,
  );
  const favor = (team: Team) => (active: boolean) => {
    setFavorite(match.competition, active ? team.id : null).catch(() => {});
    setPicked(active ? team.id : null);
  };
  let order = 0;
  const scoreboard = {
    homeTeam,
    awayTeam,
    homeTotal: match.homeScore ?? 0,
    awayTotal: match.awayScore ?? 0,
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen
        options={{
          title: formatRound(match.roundLabel) || 'Jogo',
          headerRight: () => (
            <ShareButton
              accessibilityLabel="Compartilhar o jogo"
              testID="share-match"
              message={() =>
                matchShareMessage(match, homeTeam, awayTeam, competitionName)
              }
            />
          ),
        }}
      />

      {/* The score block grows into place, the rest follows it in. */}
      <EnterMotion from={{ y: 8, scale: 0.94 }} style={styles.teams}>
        <TeamColumn
          team={homeTeam}
          favorite={favoriteId === homeTeam.id}
          onFavorite={favor(homeTeam)}
        />
        <View style={styles.middle}>
          {change && label && (
            <View style={styles.celebration}>
              <GoalCelebration
                key={change.key}
                label={label}
                confetti={ours}
                testID="goal-celebration"
              />
            </View>
          )}
          <View
            accessible
            accessibilityLabel={
              match.homeScore !== null && match.awayScore !== null
                ? `${match.homeScore} x ${match.awayScore}`
                : 'x'
            }
            testID="score-line"
            style={styles.scoreLine}
          >
            {match.homeScore !== null && match.awayScore !== null ? (
              <>
                <RollingScore value={match.homeScore} style={styles.score} />
                <AppText style={styles.score}>x</AppText>
                <RollingScore value={match.awayScore} style={styles.score} />
              </>
            ) : (
              <AppText style={styles.score}>x</AppText>
            )}
          </View>
          {match.penalties ? (
            <AppText
              variant="captionStrong"
              tone="secondary"
              capped
              testID="penalties"
            >
              {`Pênaltis: ${match.penalties.home} x ${match.penalties.away}`}
            </AppText>
          ) : null}
          {match.status === 'live' && <LiveBadge testID="live-badge" />}
        </View>
        <TeamColumn
          team={awayTeam}
          favorite={favoriteId === awayTeam.id}
          onFavorite={favor(awayTeam)}
        />
      </EnterMotion>

      {pickedTeam && (
        <EnterMotion key={pickedTeam.id} from={{ y: 8, scale: 0.9 }}>
          <AppText
            variant="captionStrong"
            tone="accent"
            style={[styles.picked, { backgroundColor: colors.primarySoft }]}
            testID="favorite-picked"
          >
            {`${getTeamName(pickedTeam.name)} agora é o seu time no ${competitionName}`}
          </AppText>
        </EnterMotion>
      )}

      <EnterMotion delay={staggerDelay(1)}>
        <Info>{formatMatchDate(match.startsAt)}</Info>
        {place.length > 0 && <Info>{place}</Info>}
      </EnterMotion>

      {match.setScores.length > 0 && hasResult && (
        <Section title="Sets" order={order++}>
          <PeriodScoreboard
            testID="set-scores"
            {...scoreboard}
            periods={match.setScores.map((set, index) => ({
              label: `${index + 1}º`,
              name: `${index + 1}º set`,
              home: set.home,
              away: set.away,
            }))}
            totalLabel="Sets"
          />
        </Section>
      )}

      {match.periodScores && hasResult && (
        <Section title="Placar por quarto" order={order++}>
          <PeriodScoreboard
            testID="quarter-scores"
            {...scoreboard}
            periods={quarterColumns(match.periodScores)}
            totalLabel={totalLabel}
          />
        </Section>
      )}

      {events && hasResult && (
        <>
          <Section title="Placar por tempo" order={order++}>
            <PeriodScoreboard
              testID="half-scores"
              {...scoreboard}
              periods={goalsByPeriod(events).map(({ period, home, away }) => ({
                label: periodShortName(period),
                name: periodName(period),
                home,
                away,
              }))}
              totalLabel={totalLabel}
            />
          </Section>
          <Section title="Lances" order={order++}>
            {events.length > 0 ? (
              <MatchTimeline
                events={events}
                homeTeam={homeTeam}
                awayTeam={awayTeam}
              />
            ) : (
              <Info>Sem gols nem expulsões</Info>
            )}
          </Section>
        </>
      )}

      {/* A game that started without a known channel has nothing to show
          here: "a definir" only makes sense before kickoff. */}
      {(match.channels.length > 0 || !hasStarted) && (
        <Section title="Onde assistir" order={order++}>
          <ChannelButtons channels={match.channels} centered />
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  empty: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  centered: {
    textAlign: 'center',
  },
  content: {
    gap: spacing.sm,
    padding: spacing.xl,
  },
  teams: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  team: {
    alignItems: 'center',
    flex: 1,
    gap: spacing.sm,
  },
  middle: {
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    paddingHorizontal: spacing.md,
  },
  scoreLine: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  score: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.bold,
    lineHeight: typography.size.xxl + 6,
  },
  celebration: {
    alignItems: 'center',
    left: -spacing.xxxl,
    position: 'absolute',
    right: -spacing.xxxl,
    top: -spacing.xl - spacing.sm,
  },
  section: {
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  picked: {
    alignSelf: 'center',
    borderRadius: radius.pill,
    marginBottom: spacing.sm,
    overflow: 'hidden',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    textAlign: 'center',
  },
});
