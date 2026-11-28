import { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { Icon } from '@/shared/ui/Icon';
import { SportIcon } from '@/shared/ui/SportIcon';
import { useTheme } from '@/shared/theme/ThemeContext';
import type { Match, RaceSession, Team } from '@/shared/api/snapshot';
import { describeMatch } from '@/entities/match/lib/accessibility';
import { describeSession } from '@/entities/session/lib/sessions';
import { getTeamName } from '@/shared/lib/teamName';
import {
  iconSize,
  radius,
  spacing,
  touchTarget,
} from '@/shared/theme/designTokens';
import type { Agenda, AgendaItem } from '../lib/agenda';

interface AgendaListProps {
  agenda: Agenda;
  teamsById: Map<string, Team>;
  isFavoriteMatch: (match: Match) => boolean;
  /** "18:45", for the line that marks now. */
  nowLabel: string;
  onMatch: (match: Match) => void;
  onSession: (session: RaceSession) => void;
}

const score = ({ homeScore, awayScore }: Match) =>
  homeScore !== null && awayScore !== null
    ? `${homeScore} × ${awayScore}`
    : null;

/** One game or session: sport, who plays, and where it is on. */
function AgendaRow({
  item,
  teamsById,
  favorite,
  onPress,
}: {
  item: AgendaItem;
  teamsById: Map<string, Team>;
  favorite: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const event = item.match ?? item.session;
  const live = event.status === 'live';
  const started = live || event.status === 'finished';

  let title: string;
  let label: string;
  let result: string | null = null;
  if (item.match) {
    const home = teamsById.get(item.match.homeTeamId)?.name ?? '';
    const away = teamsById.get(item.match.awayTeamId)?.name ?? '';
    title = `${getTeamName(home)} × ${getTeamName(away)}`;
    label = describeMatch({
      match: item.match,
      homeName: home,
      awayName: away,
      favorite,
    });
    result = score(item.match);
  } else {
    title = `${item.session.grandPrix} · ${item.session.name}`;
    label = describeSession(item.session);
  }

  const channels = event.channels.slice(0, 2).join(' · ');
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={`agenda-${item.key}`}
      style={styles.row}
      onPress={onPress}
    >
      <SportIcon
        sport={item.sport}
        size={iconSize.sm}
        color={colors.textSecondary}
      />
      <View style={styles.body}>
        <View style={styles.titleLine}>
          {favorite ? (
            <Icon name="star" size={14} color={colors.primary} />
          ) : null}
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.title}>
            {title}
          </AppText>
          {channels ? (
            <AppText variant="captionStrong" tone="accent" capped>
              {channels}
            </AppText>
          ) : started ? null : (
            <AppText variant="caption" tone="tertiary" capped>
              a definir
            </AppText>
          )}
        </View>
        {started && (result || live) ? (
          <AppText
            variant="captionStrong"
            capped
            style={live ? { color: colors.live } : undefined}
            tone={live ? 'inherit' : 'secondary'}
          >
            {[result, live ? 'ao vivo' : null].filter(Boolean).join(' · ')}
          </AppText>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

/**
 * The day by time: the hour in a column, the games of that hour under it,
 * a line at now, and today's finished games folded on top.
 */
export function AgendaList({
  agenda,
  teamsById,
  isFavoriteMatch,
  nowLabel,
  onMatch,
  onSession,
}: AgendaListProps) {
  const { colors } = useTheme();
  const [showFinished, setShowFinished] = useState(false);
  const { finished, groups, nowAt } = agenda;

  const row = (item: AgendaItem) => (
    <AgendaRow
      key={item.key}
      item={item}
      teamsById={teamsById}
      favorite={item.match ? isFavoriteMatch(item.match) : false}
      onPress={() =>
        item.match ? onMatch(item.match) : onSession(item.session)
      }
    />
  );

  const nowLine = (
    <View
      key="now"
      accessible
      accessibilityLabel={`Agora, ${nowLabel}`}
      testID="agenda-now"
      style={styles.now}
    >
      <AppText variant="tiny" capped style={{ color: colors.live }}>
        {`AGORA ${nowLabel}`}
      </AppText>
      <View style={[styles.nowLine, { backgroundColor: colors.live }]} />
    </View>
  );

  return (
    <View style={styles.list}>
      {finished.length > 0 ? (
        <View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded: showFinished }}
            testID="agenda-finished"
            style={[styles.folded, { backgroundColor: colors.surfaceAlt }]}
            onPress={() => setShowFinished((open) => !open)}
          >
            <AppText variant="caption" tone="secondary">
              {finished.length === 1
                ? '1 encerrado'
                : `${finished.length} encerrados`}
            </AppText>
            <Icon
              name="chevron-right"
              size={iconSize.sm}
              color={colors.textTertiary}
              style={showFinished ? styles.open : undefined}
            />
          </TouchableOpacity>
          {showFinished ? (
            <View style={styles.finished}>{finished.map(row)}</View>
          ) : null}
        </View>
      ) : null}

      {nowAt === 0 && groups.length > 0 ? nowLine : null}
      {groups.map((group, index) => (
        <View key={`${group.time}-${index}`}>
          <View style={styles.group}>
            <AppText
              variant="labelStrong"
              capped
              tone={group.live ? 'inherit' : 'primary'}
              style={[styles.time, group.live && { color: colors.live }]}
            >
              {group.time}
            </AppText>
            <View style={styles.items}>{group.items.map(row)}</View>
          </View>
          {nowAt === index + 1 && index + 1 < groups.length ? nowLine : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  folded: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: touchTarget - 4,
    paddingHorizontal: spacing.md,
  },
  open: {
    transform: [{ rotate: '90deg' }],
  },
  finished: {
    marginLeft: 52 + spacing.sm,
    opacity: 0.7,
  },
  group: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  time: {
    paddingTop: spacing.md,
    width: 52,
  },
  items: {
    flex: 1,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: touchTarget,
    paddingVertical: spacing.xs,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  title: {
    flex: 1,
  },
  now: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginVertical: spacing.xs,
  },
  nowLine: {
    flex: 1,
    height: 1.5,
    opacity: 0.6,
  },
});
