import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { BroadcasterPill } from '@/shared/ui/BroadcasterPill';
import { LiveBadge } from '@/shared/ui/LiveBadge';
import { useTheme } from '@/shared/theme/ThemeContext';
import type {
  CompetitionPhase,
  KnockoutTie,
  Match,
  Team,
  TieSide,
} from '@/shared/api/snapshot';
import { TeamCircle } from '@/entities/team/ui/TeamCircle';
import { getTeamName } from '@/shared/lib/teamName';
import { formatMatchDate } from '@/shared/lib/date';
import { spacing, touchTarget } from '@/shared/theme/designTokens';
import {
  focusMatch,
  isTold,
  legName,
  sideScore,
  sortTies,
  splitSides,
  tieMatches,
  type SideScore,
} from '../lib/knockout';

const BADGE_SIZE = 24;

interface KnockoutListProps {
  phase: CompetitionPhase;
  matchesById: Map<string, Match>;
  teamsById: Map<string, Team>;
  isFavorite: (teamId: string) => boolean;
  onOpenMatch: (id: string) => void;
}

const sideName = (side: TieSide, teamsById: Map<string, Team>) => {
  const team = side.teamId ? teamsById.get(side.teamId) : undefined;
  return team ? getTeamName(team.name) : (side.label ?? 'A definir');
};

/** "Flamengo 3, Vasco 2, Flamengo passou", for screen readers. */
export function describeTie(
  tie: KnockoutTie,
  teamsById: Map<string, Team>,
  home: SideScore,
  away: SideScore,
  next: string | null,
): string {
  const side = (s: TieSide, score: SideScore) =>
    [
      sideName(s, teamsById),
      score.total === null ? '' : String(score.total),
      score.penalties === null ? '' : `(${score.penalties} nos pênaltis)`,
    ]
      .filter(Boolean)
      .join(' ');
  const winner = tie.winnerTeamId
    ? `${getTeamName(teamsById.get(tie.winnerTeamId)?.name ?? '')} passou`
    : '';
  return [`${side(tie.home, home)} x ${side(tie.away, away)}`, winner, next]
    .filter(Boolean)
    .join(', ');
}

function SideRow({
  side,
  score,
  legs,
  teamsById,
  outcome,
  favorite,
  scores,
}: {
  side: TieSide;
  score: SideScore;
  legs: number;
  teamsById: Map<string, Team>;
  /** Went through, went out, or not decided yet. */
  outcome: 'won' | 'lost' | null;
  favorite: boolean;
  /** No game begun yet: no score columns either. */
  scores: boolean;
}) {
  const { colors } = useTheme();
  const team = side.teamId ? teamsById.get(side.teamId) : undefined;
  const tone = outcome === 'lost' ? 'secondary' : 'primary';
  const strong = outcome === 'won' || favorite;
  const cell = (value: number | null, key: string, bold = false) => (
    <AppText
      key={key}
      variant={bold ? 'bodyStrong' : 'body'}
      tone={tone}
      capped
      style={styles.score}
    >
      {value === null ? '–' : String(value)}
    </AppText>
  );

  return (
    <View style={styles.side}>
      {team ? (
        <TeamCircle team={team} size={BADGE_SIZE} />
      ) : (
        <View
          style={[styles.unknownBadge, { borderColor: colors.controlBorder }]}
        />
      )}
      <AppText
        variant={strong ? 'bodyStrong' : 'body'}
        tone={team ? tone : 'secondary'}
        capped
        numberOfLines={1}
        style={[styles.name, !team && styles.unknown]}
      >
        {sideName(side, teamsById)}
      </AppText>
      {score.penalties !== null ? (
        <AppText variant="caption" tone="secondary" capped>
          {`(${score.penalties})`}
        </AppText>
      ) : null}
      {!scores
        ? null
        : legs > 1
          ? [
              ...score.legs.map((value, index) => cell(value, `leg-${index}`)),
              // A leg not in the data yet still takes its column.
              ...Array.from(
                { length: Math.max(0, legs - score.legs.length) },
                (_, index) => cell(null, `missing-${index}`),
              ),
              cell(score.total, 'total', true),
            ]
          : cell(score.total, 'total', true)}
    </View>
  );
}

function TieCard({
  tie,
  legs,
  matchesById,
  teamsById,
  isFavorite,
  onOpenMatch,
}: Omit<KnockoutListProps, 'phase'> & { tie: KnockoutTie; legs: number }) {
  const matches = tieMatches(tie, matchesById);
  const home = sideScore(tie.home, true, matches);
  const away = sideScore(tie.away, false, matches);
  const focus = focusMatch(matches);
  // Score columns once a game has begun: before it, only the date.
  const started = matches.some((match) => match.homeScore !== null);
  const focusIndex = focus ? matches.indexOf(focus) : -1;
  const leg = legName(focusIndex, legs);
  const upcoming =
    focus && (focus.status === 'scheduled' || focus.status === 'postponed');
  const next = upcoming
    ? [leg, formatMatchDate(focus.startsAt)].filter(Boolean).join(' · ')
    : null;
  const outcome = (side: TieSide) =>
    tie.winnerTeamId === null || side.teamId === null
      ? null
      : side.teamId === tie.winnerTeamId
        ? 'won'
        : 'lost';
  const favorite = (side: TieSide) =>
    side.teamId !== null && isFavorite(side.teamId);

  const body = (
    <>
      {legs > 1 && started ? (
        <View
          style={styles.side}
          importantForAccessibility="no-hide-descendants"
        >
          <View style={styles.headSpacer} />
          {Array.from({ length: legs }, (_, index) => (
            <AppText
              key={index}
              variant="tiny"
              tone="tertiary"
              capped
              style={styles.score}
            >
              {(legName(index, legs) ?? '').toUpperCase()}
            </AppText>
          ))}
          <AppText variant="tiny" tone="tertiary" capped style={styles.score}>
            TOTAL
          </AppText>
        </View>
      ) : null}
      <SideRow
        side={tie.home}
        score={home}
        legs={legs}
        teamsById={teamsById}
        outcome={outcome(tie.home)}
        favorite={favorite(tie.home)}
        scores={started}
      />
      <SideRow
        side={tie.away}
        score={away}
        legs={legs}
        teamsById={teamsById}
        outcome={outcome(tie.away)}
        favorite={favorite(tie.away)}
        scores={started}
      />
      {focus?.status === 'live' ? (
        <View style={styles.footer}>
          <LiveBadge />
          {leg ? (
            <AppText variant="caption" tone="secondary">
              {leg}
            </AppText>
          ) : null}
        </View>
      ) : next && focus ? (
        <View style={styles.footer}>
          <AppText variant="caption" tone="secondary" style={styles.when}>
            {next}
          </AppText>
          {focus.channels.map((channel) => (
            <BroadcasterPill key={channel} name={channel} />
          ))}
        </View>
      ) : null}
    </>
  );

  return (
    <Card style={styles.card} testID={`tie-${tie.id}`}>
      {focus ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={describeTie(tie, teamsById, home, away, next)}
          accessibilityHint="Abre o jogo"
          testID={`tie-open-${tie.id}`}
          style={styles.body}
          onPress={() => onOpenMatch(focus.id)}
        >
          {body}
        </TouchableOpacity>
      ) : (
        <View
          accessible
          accessibilityLabel={describeTie(tie, teamsById, home, away, next)}
          style={styles.body}
        >
          {body}
        </View>
      )}
    </Card>
  );
}

/**
 * A knockout round: one card per tie, the user's team first. A single game
 * shows its score; home and away show each leg and the total. Penalties in
 * brackets, the club that went through in bold and the other one greyed.
 * A tap opens the game on now, or the next one, or the last.
 */
export function KnockoutList(props: KnockoutListProps) {
  const { phase, isFavorite } = props;
  // "Sorteio x Sorteio" says nothing: such ties wait for the draw.
  const ties = sortTies(
    (phase.ties ?? []).map(splitSides).filter(isTold),
    isFavorite,
  );
  if (ties.length === 0) {
    return (
      <AppText
        variant="body"
        tone="secondary"
        testID="ties-empty"
        style={styles.empty}
      >
        Os confrontos desta fase ainda não foram definidos.
      </AppText>
    );
  }
  return (
    <View style={styles.list}>
      {ties.map((tie) => (
        <TieCard key={tie.id} tie={tie} legs={phase.legs ?? 1} {...props} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
  },
  card: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  body: {
    gap: spacing.xs,
    minHeight: touchTarget,
  },
  side: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 30,
  },
  headSpacer: {
    flex: 1,
  },
  unknownBadge: {
    borderRadius: BADGE_SIZE / 2,
    borderStyle: 'dashed',
    borderWidth: 1,
    height: BADGE_SIZE,
    width: BADGE_SIZE,
  },
  name: {
    flex: 1,
  },
  unknown: {
    fontStyle: 'italic',
  },
  score: {
    textAlign: 'center',
    width: 44,
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  when: {
    marginRight: spacing.xs,
  },
  empty: {
    lineHeight: 20,
    padding: spacing.lg,
    textAlign: 'center',
  },
});
