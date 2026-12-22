import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { useTheme } from '@/shared/theme/ThemeContext';
import { CompetitionSlug } from '@/shared/api/snapshot';
import type { CompetitionStarts } from '@/shared/api/database';
import { getCompetition } from '@/shared/config/competitions';
import { formatDay } from '@/shared/lib/date';
import { Button } from '@/shared/ui/Button';
import { CheckRow } from '@/shared/ui/CheckRow';
import { SportIcon } from '@/shared/ui/SportIcon';
import {
  iconSize,
  radius,
  sectionLabel,
  spacing,
  touchTarget,
} from '@/shared/theme/designTokens';

interface OfferCardProps {
  /** The group's name, as the file gives it ("Estaduais"). */
  name: string;
  competitions: CompetitionSlug[];
  /** When each one starts, or plays next, to help the choice. */
  starts?: Partial<Record<CompetitionSlug, CompetitionStarts>> | undefined;
  /** From the start of today: before it, the competition has begun. */
  todayMs: number;
  onAnswer: (picked: CompetitionSlug[]) => void;
}

/** "Começa sáb, 03/01", or the next game once it has begun. */
export function startText(
  starts: CompetitionStarts | undefined,
  todayMs: number,
): string | null {
  if (!starts?.next) return null;
  const day = formatDay(new Date(starts.next));
  return starts.first >= todayMs ? `Começa ${day}` : `Próximo jogo ${day}`;
}

/**
 * Asks once which competitions of a group to follow (the state
 * championships): they are never followed by themselves, since few people
 * want all five. Nothing comes marked.
 */
export function OfferCard({
  name,
  competitions,
  starts,
  todayMs,
  onAnswer,
}: OfferCardProps) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState<CompetitionSlug[]>([]);
  const [first] = competitions;
  const sport = first ? getCompetition(first).sport : 'futebol';

  const toggle = (slug: CompetitionSlug, on: boolean) =>
    setPicked((current) =>
      on ? [...current, slug] : current.filter((item) => item !== slug),
    );

  return (
    <View
      testID="offer-card"
      style={[
        styles.card,
        { backgroundColor: colors.primarySoft, borderColor: colors.primary },
      ]}
    >
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: colors.surface }]}>
          <SportIcon sport={sport} size={iconSize.lg} color={colors.primary} />
        </View>
        <View style={styles.title}>
          <AppText style={[sectionLabel, { color: colors.primary }]}>
            Novidade
          </AppText>
          <AppText variant="heading" accessibilityRole="header">
            {`Os ${name.toLowerCase()} chegaram`}
          </AppText>
        </View>
      </View>
      <AppText variant="body" style={styles.text}>
        Escolha os que você quer acompanhar. Dá para mudar depois em
        Configurações.
      </AppText>
      <View style={[styles.list, { backgroundColor: colors.surface }]}>
        {competitions.map((slug, index) => (
          <CheckRow
            key={slug}
            testID={`offer-${slug}`}
            label={getCompetition(slug).name}
            detail={startText(starts?.[slug], todayMs)}
            checked={picked.includes(slug)}
            onToggle={(on) => toggle(slug, on)}
            style={[
              styles.row,
              index > 0 && {
                borderTopColor: colors.borderLight,
                borderTopWidth: StyleSheet.hairlineWidth,
              },
            ]}
          />
        ))}
      </View>
      <View style={styles.actions}>
        <Button
          label={
            picked.length > 0 ? `Acompanhar ${picked.length}` : 'Acompanhar'
          }
          disabled={picked.length === 0}
          testID="offer-follow"
          style={styles.action}
          onPress={() => onAnswer(picked)}
        />
        <Button
          label="Agora não"
          variant="secondary"
          testID="offer-dismiss"
          style={styles.action}
          onPress={() => onAnswer([])}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    padding: spacing.lg,
  },
  head: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  icon: {
    alignItems: 'center',
    borderRadius: radius.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  title: {
    flex: 1,
    gap: 2,
  },
  text: {
    lineHeight: 20,
  },
  list: {
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  row: {
    minHeight: touchTarget + spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
  },
});
