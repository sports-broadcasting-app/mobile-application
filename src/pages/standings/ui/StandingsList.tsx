import { Fragment, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { AppText } from '@/shared/ui/AppText';
import { useTheme } from '@/shared/theme/ThemeContext';
import { Sport, Standing, Team } from '@/shared/api/snapshot';
import { describeStanding } from '@/entities/match/lib/accessibility';
import { getTeamName } from '@/shared/lib/teamName';
import { TeamCircle } from '@/entities/team/ui/TeamCircle';
import {
  STANDINGS_COLUMNS,
  STANDINGS_TABLE,
  type StandingsCut,
  type StandingsTableColumn,
} from '@/shared/config/competitions';
import {
  sectionLabel,
  spacing,
  touchTarget,
  typography,
} from '@/shared/theme/designTokens';

interface StandingsListProps {
  sport: Sport;
  standings: Standing[];
  teamsById: Map<string, Team>;
  isFavorite: (teamId: string) => boolean;
  /** Lines across the table (playoffs, relegation), inside each group. */
  cuts?: StandingsCut[] | undefined;
}

/**
 * The rows split by `group`, in the order they come. A competition with a
 * single table gives one unnamed group.
 */
export function groupStandings(
  standings: Standing[],
): { name: string | undefined; rows: Standing[] }[] {
  const groups: { name: string | undefined; rows: Standing[] }[] = [];
  for (const standing of standings) {
    const last = groups[groups.length - 1];
    if (last && last.name === standing.group) last.rows.push(standing);
    else groups.push({ name: standing.group, rows: [standing] });
  }
  return groups;
}

/** "Playoffs: até o 8º" / "Rebaixamento: a partir do 17º". */
export function describeCut({ after, label, below }: StandingsCut): string {
  return below
    ? `${label}: a partir do ${after + 1}º`
    : `${label}: até o ${after}º`;
}

/** "J jogos · V-D vitórias e derrotas · …", the table's legend in one line. */
export function legendOf(columns: StandingsTableColumn[]): string {
  return columns.map(({ code, label }) => `${code} ${label}`).join(' · ');
}

function CutLine({ cut }: { cut: StandingsCut }) {
  const { colors } = useTheme();
  const color = cut.below ? colors.error : colors.primary;
  return (
    <View
      accessible
      accessibilityLabel={describeCut(cut)}
      testID={`standing-cut-${cut.after}`}
      style={styles.cut}
    >
      {/* SVG: iOS draws no dashed border on a single side. */}
      <Svg height={2} style={styles.cutLine}>
        <Line
          x1="0"
          y1="1"
          x2="100%"
          y2="1"
          stroke={color}
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      </Svg>
      <AppText variant="tiny" capped style={[styles.cutLabel, { color }]}>
        {`${cut.label.toUpperCase()} ${cut.below ? '↓' : '↑'}`}
      </AppText>
    </View>
  );
}

/**
 * The compact table: position, team, a few numbers, and the number that
 * ranks it last and in bold. Tapping the header explains the columns.
 */
export function StandingsList({
  sport,
  standings,
  teamsById,
  isFavorite,
  cuts = [],
}: StandingsListProps) {
  const { colors } = useTheme();
  const [explained, setExplained] = useState(false);
  const columns = STANDINGS_TABLE[sport];

  const renderRow = (standing: Standing, next: Standing | undefined) => {
    const team = teamsById.get(standing.teamId);
    if (!team) return null;
    const favorite = isFavorite(team.id);
    const cut = next
      ? cuts.find(({ after }) => standing.position === after)
      : undefined;

    return (
      <Fragment key={team.id}>
        <View
          accessible
          accessibilityLabel={describeStanding(
            standing,
            team.name,
            STANDINGS_COLUMNS[sport],
            favorite,
          )}
          testID={`standing-row-${team.id}`}
          style={[
            styles.row,
            favorite && { backgroundColor: colors.primarySoft },
          ]}
        >
          <AppText
            variant="caption"
            tone="secondary"
            capped
            style={styles.position}
          >
            {standing.position}
          </AppText>
          <View style={styles.team}>
            <TeamCircle team={team} size={22} />
            <AppText
              variant="body"
              tone={favorite ? 'accent' : 'primary'}
              capped
              numberOfLines={1}
              style={styles.teamName}
            >
              {getTeamName(team.name)}
            </AppText>
          </View>
          {columns.map(({ code, text, strong, wide }) => (
            <AppText
              key={code}
              variant={strong ? 'labelStrong' : 'caption'}
              tone={strong ? 'primary' : 'secondary'}
              capped
              style={[styles.column, wide && styles.wide]}
            >
              {text(standing)}
            </AppText>
          ))}
        </View>
        {cut ? <CutLine cut={cut} /> : null}
      </Fragment>
    );
  };

  return (
    <View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={
          explained ? 'Esconder o que são as colunas' : 'O que são as colunas'
        }
        testID="standings-header"
        style={styles.header}
        onPress={() => setExplained((open) => !open)}
      >
        <View style={styles.position} />
        <View style={styles.team} />
        {columns.map(({ code, wide }) => (
          <AppText
            variant="tiny"
            tone="tertiary"
            capped
            key={code}
            style={[styles.column, wide && styles.wide]}
          >
            {code}
          </AppText>
        ))}
      </TouchableOpacity>
      {explained ? (
        <AppText
          variant="caption"
          tone="secondary"
          testID="standings-legend"
          style={[styles.legend, { backgroundColor: colors.surfaceAlt }]}
        >
          {legendOf(columns)}
        </AppText>
      ) : null}

      {groupStandings(standings).map(({ name, rows }, index) => (
        <Fragment key={index}>
          {name !== undefined && (
            <AppText
              accessibilityRole="header"
              capped
              testID={`standing-group-${name}`}
              style={[
                styles.group,
                {
                  backgroundColor: colors.surfaceAlt,
                  color: colors.sectionHeaderText,
                },
              ]}
            >
              {name}
            </AppText>
          )}
          {rows.map((standing, row) => renderRow(standing, rows[row + 1]))}
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: touchTarget - 8,
    paddingHorizontal: spacing.md,
  },
  legend: {
    marginBottom: spacing.xs,
    marginHorizontal: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: spacing.sm,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  group: {
    ...sectionLabel,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  position: {
    width: 26,
  },
  team: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  teamName: {
    flexShrink: 1,
  },
  column: {
    textAlign: 'right',
    width: 30,
  },
  wide: {
    width: 42,
  },
  cut: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
  },
  cutLine: {
    flex: 1,
  },
  cutLabel: {
    fontWeight: typography.weight.bold,
    letterSpacing: 0.4,
  },
});
