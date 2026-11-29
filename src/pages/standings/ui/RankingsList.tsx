import { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { SegmentedChips } from '@/shared/ui/SegmentedChips';
import { useTheme } from '@/shared/theme/ThemeContext';
import type { Ranking, RankingRow } from '@/shared/api/snapshot';
import { spacing, touchTarget } from '@/shared/theme/designTokens';
import { formatDayMonth } from '@/shared/lib/date';

/** "1º, Lando Norris, McLaren, 408 pontos, 7 vitórias". */
export function describeRankingRow(row: RankingRow): string {
  const count = (value: number, one: string, many: string) =>
    `${value} ${value === 1 ? one : many}`;
  return [
    `${row.position}º`,
    row.name,
    row.team ?? '',
    count(row.points, 'ponto', 'pontos'),
    row.wins === undefined ? '' : count(row.wins, 'vitória', 'vitórias'),
  ]
    .filter(Boolean)
    .join(', ');
}

/**
 * A motorsport series' standings: one table at a time (Pilotos, Equipes,
 * a WEC class…), picked by chips when there are several. Each row: the
 * position, the driver or team (a driver's team under the name), the wins
 * when the source gives them, and the points last and in bold, like the
 * clubs' table.
 */
export function RankingsList({ rankings }: { rankings: Ranking[] }) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  const [explained, setExplained] = useState(false);
  const [first] = rankings;
  const ranking = rankings.find((r) => r.id === picked) ?? first;
  if (!ranking) return null;
  const hasWins = ranking.rows.some((row) => row.wins !== undefined);
  const legend = hasWins ? 'V vitórias · PTS pontos' : 'PTS pontos';

  return (
    <View style={styles.container}>
      {rankings.length > 1 ? (
        <SegmentedChips
          options={rankings.map(({ id, title }) => ({
            value: id,
            label: title,
          }))}
          selected={ranking.id}
          onSelect={setPicked}
          scrollable
        />
      ) : null}
      {ranking.updatedAt ? (
        // ge updates the F1 tables by hand, hours after a race.
        <AppText
          variant="caption"
          tone="tertiary"
          testID="rankings-updated"
          style={styles.updated}
        >
          {`Atualizada pelo ge em ${formatDayMonth(ranking.updatedAt)}`}
        </AppText>
      ) : null}
      <Card style={styles.table}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={
            explained ? 'Esconder o que são as colunas' : 'O que são as colunas'
          }
          testID="rankings-header"
          style={styles.header}
          onPress={() => setExplained((open) => !open)}
        >
          <View style={styles.position} />
          <View style={styles.name} />
          {hasWins ? (
            <AppText
              variant="tiny"
              tone="tertiary"
              capped
              style={styles.column}
            >
              V
            </AppText>
          ) : null}
          <AppText
            variant="tiny"
            tone="tertiary"
            capped
            style={[styles.column, styles.wide]}
          >
            PTS
          </AppText>
        </TouchableOpacity>
        {explained ? (
          <AppText
            variant="caption"
            tone="secondary"
            testID="rankings-legend"
            style={[styles.legend, { backgroundColor: colors.surfaceAlt }]}
          >
            {legend}
          </AppText>
        ) : null}
        {ranking.rows.length === 0 ? (
          <AppText
            variant="body"
            tone="secondary"
            testID="rankings-empty"
            style={styles.empty}
          >
            A temporada ainda não começou.
          </AppText>
        ) : (
          ranking.rows.map((row) => (
            <View
              key={`${row.position}-${row.name}`}
              accessible
              accessibilityLabel={describeRankingRow(row)}
              testID={`ranking-row-${row.position}`}
              style={styles.row}
            >
              <AppText
                variant="caption"
                tone="secondary"
                capped
                style={styles.position}
              >
                {row.position}
              </AppText>
              <View style={styles.name}>
                <AppText variant="body" capped numberOfLines={1}>
                  {row.name}
                </AppText>
                {row.team ? (
                  <AppText
                    variant="caption"
                    tone="secondary"
                    capped
                    numberOfLines={1}
                  >
                    {row.team}
                  </AppText>
                ) : null}
              </View>
              {hasWins ? (
                <AppText
                  variant="caption"
                  tone="secondary"
                  capped
                  style={styles.column}
                >
                  {row.wins ?? 0}
                </AppText>
              ) : null}
              <AppText
                variant="labelStrong"
                capped
                style={[styles.column, styles.wide]}
              >
                {row.points}
              </AppText>
            </View>
          ))
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  updated: {
    marginHorizontal: spacing.lg,
  },
  table: {
    marginHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: touchTarget - 8,
    paddingHorizontal: spacing.md,
  },
  legend: {
    borderRadius: spacing.sm,
    marginBottom: spacing.xs,
    marginHorizontal: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  position: {
    width: 26,
  },
  name: {
    flex: 1,
  },
  column: {
    textAlign: 'right',
    width: 30,
  },
  wide: {
    width: 42,
  },
  empty: {
    padding: spacing.lg,
    textAlign: 'center',
  },
});
