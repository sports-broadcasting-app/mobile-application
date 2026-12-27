import { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TeamCircle } from '@/entities/team/ui/TeamCircle';
import type { CompetitionSlug } from '@/shared/api/snapshot';
import { tapFeedback } from '@/shared/lib/haptics';
import { useTheme } from '@/shared/theme/ThemeContext';
import {
  iconSize,
  radius,
  sectionLabel,
  spacing,
  typography,
} from '@/shared/theme/designTokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Checkbox } from '@/shared/ui/Checkbox';
import { EnterMotion } from '@/shared/ui/EnterMotion';
import { IconButton } from '@/shared/ui/IconButton';
import { IconTile } from '@/shared/ui/IconTile';
import { SportIcon } from '@/shared/ui/SportIcon';
import { followLabel, type OfferChoice } from '../lib/offer';
import type { OfferData } from '../model/useOffer';

interface OfferScreenProps {
  visible: boolean;
  data: OfferData;
  /** The answer, kept for good: the offer never comes back. */
  onAnswer: (picked: CompetitionSlug[]) => void;
  /** Closed without an answer (Android back): back on the next launch. */
  onClose: () => void;
}

/** Side of a club badge on a tile. */
const CLUB_SIZE = 22;

/**
 * The season's new competitions, full screen, in two steps: first what came
 * (the cups already in the user's football, the state championships to
 * choose), then the state championships, the favorite's one marked. It
 * replaces the Home card people scrolled past.
 */
export function OfferScreen({
  visible,
  data,
  onAnswer,
  onClose,
}: OfferScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<1 | 2>(1);
  const [picked, setPicked] = useState<CompetitionSlug[]>(() =>
    data.choices.filter((choice) => choice.favorite).map(({ slug }) => slug),
  );
  const group = data.name.toLowerCase();
  const hasFavorite = data.choices.some((choice) => choice.favorite);
  const pickedChoices = data.choices.filter(({ slug }) =>
    picked.includes(slug),
  );

  const toggle = (slug: CompetitionSlug) => {
    tapFeedback();
    setPicked((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : [...current, slug],
    );
  };

  const back = () => (step === 2 ? setStep(1) : onClose());

  const steps = (
    <View
      style={styles.steps}
      accessible
      accessibilityLabel={`Passo ${step} de 2`}
    >
      {[1, 2].map((n) => (
        <View
          key={n}
          style={[
            styles.step,
            {
              backgroundColor: n <= step ? colors.primary : colors.surfaceAlt,
            },
          ]}
        />
      ))}
    </View>
  );

  const frame = {
    backgroundColor: colors.background,
    paddingBottom: insets.bottom,
    paddingTop: insets.top,
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={back}
    >
      <View style={[styles.container, frame]} testID="offer-screen">
        {step === 1 ? (
          <EnterMotion key="step-1" from={{ x: -24 }} style={styles.container}>
            <ScrollView contentContainerStyle={styles.content}>
              {steps}
              <View
                style={[styles.hero, { backgroundColor: colors.primarySoft }]}
              >
                <SportIcon
                  sport="futebol"
                  size={iconSize.xl + spacing.lg}
                  color={colors.primary}
                />
              </View>
              <AppText style={[sectionLabel, { color: colors.primary }]}>
                {data.season
                  ? `Novidade · temporada ${data.season}`
                  : 'Novidade'}
              </AppText>
              <AppText accessibilityRole="header" style={styles.title}>
                {data.featured.length > 0
                  ? 'O futebol com mata-mata chegou'
                  : `Os ${group} chegaram`}
              </AppText>
              <AppText tone="secondary" style={styles.text}>
                Tabela de cada fase, os confrontos de ida e volta e onde passa
                cada jogo.
              </AppText>

              <View style={styles.cards}>
                {data.featured.map((item) => (
                  <View
                    key={item.slug}
                    testID={`offer-featured-${item.slug}`}
                    style={[styles.card, { backgroundColor: colors.surface }]}
                  >
                    <IconTile size={40}>
                      <SportIcon
                        sport="futebol"
                        size={iconSize.lg}
                        color={colors.textSecondary}
                      />
                    </IconTile>
                    <View style={styles.cardText}>
                      <AppText variant="labelStrong">{item.name}</AppText>
                      <AppText variant="caption" tone="secondary">
                        {item.start}
                      </AppText>
                    </View>
                    <View
                      style={[
                        styles.pill,
                        { backgroundColor: colors.primarySoft },
                      ]}
                    >
                      <AppText variant="captionStrong" tone="accent" capped>
                        No seu Futebol
                      </AppText>
                    </View>
                  </View>
                ))}

                <View
                  testID="offer-group"
                  style={[
                    styles.card,
                    styles.groupCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <View style={styles.regions}>
                    {data.choices.map((choice) => (
                      <View
                        key={choice.slug}
                        style={[
                          styles.region,
                          { backgroundColor: colors.surfaceAlt },
                        ]}
                      >
                        <AppText variant="tiny" tone="secondary" capped>
                          {choice.region ?? choice.label.slice(0, 2)}
                        </AppText>
                      </View>
                    ))}
                  </View>
                  <View style={styles.cardText}>
                    <AppText variant="labelStrong">
                      {`${data.choices.length} ${group}`}
                    </AppText>
                    <AppText variant="caption" tone="secondary">
                      {`${listLabels(data.choices)}: você escolhe`}
                    </AppText>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.footer}>
              <Button
                label={`Escolher os ${group}`}
                testID="offer-next"
                onPress={() => setStep(2)}
              />
              <Button
                label="Agora não"
                variant="plain"
                testID="offer-dismiss"
                onPress={() => onAnswer([])}
              />
            </View>
          </EnterMotion>
        ) : (
          <EnterMotion key="step-2" from={{ x: 24 }} style={styles.container}>
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.backRow}>
                <IconButton
                  icon="chevron-left"
                  accessibilityLabel="Voltar"
                  testID="offer-back"
                  style={styles.back}
                  onPress={() => setStep(1)}
                />
                <View style={styles.stepsBeside}>{steps}</View>
              </View>
              <AppText accessibilityRole="header" style={styles.title}>
                {`Quais ${group} você quer ver?`}
              </AppText>
              <AppText tone="secondary" style={styles.text}>
                {hasFavorite
                  ? 'Marcamos o do seu time. Os outros ficam de fora até você marcar.'
                  : 'Marque os que quer ver. Dá para mudar depois em Configurações.'}
              </AppText>

              <View style={styles.grid}>
                {data.choices.map((choice) => (
                  <ChoiceTile
                    key={choice.slug}
                    choice={choice}
                    checked={picked.includes(choice.slug)}
                    onToggle={() => toggle(choice.slug)}
                  />
                ))}
              </View>
            </ScrollView>

            <View style={styles.footer}>
              {pickedChoices.length > 0 && (
                <Button
                  label={followLabel(pickedChoices)}
                  testID="offer-follow"
                  onPress={() => onAnswer(picked)}
                />
              )}
              <Button
                label="Nenhum por enquanto"
                variant={pickedChoices.length > 0 ? 'plain' : 'primary'}
                testID="offer-none"
                onPress={() => onAnswer([])}
              />
            </View>
          </EnterMotion>
        )}
      </View>
    </Modal>
  );
}

/** "Carioca, Paulista e Mineiro". */
function listLabels(choices: OfferChoice[]): string {
  const labels = choices.map(({ label }) => label);
  return labels.length > 1
    ? `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`
    : (labels[0] ?? '');
}

function ChoiceTile({
  choice,
  checked,
  onToggle,
}: {
  choice: OfferChoice;
  checked: boolean;
  onToggle: () => void;
}) {
  const { colors } = useTheme();
  const clubs = choice.clubs.map((team) => team.name).join(', ');
  return (
    <TouchableOpacity
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={[
        choice.label,
        choice.start,
        choice.favorite ? `seu time, ${choice.favorite.name}` : '',
        clubs,
      ]
        .filter(Boolean)
        .join(', ')}
      testID={`offer-${choice.slug}`}
      style={[
        styles.tile,
        {
          backgroundColor: colors.surface,
          borderColor: checked ? colors.primary : colors.controlBorder,
        },
      ]}
      onPress={onToggle}
    >
      <IconTile size={40} active={checked}>
        {choice.region ? (
          <AppText
            variant="captionStrong"
            tone={checked ? 'onPrimary' : 'secondary'}
            capped
          >
            {choice.region}
          </AppText>
        ) : (
          <SportIcon
            sport="futebol"
            size={iconSize.lg}
            color={checked ? colors.onPrimary : colors.textSecondary}
          />
        )}
      </IconTile>
      <AppText variant="labelStrong">{choice.label}</AppText>
      <AppText variant="caption" tone="secondary">
        {choice.start}
      </AppText>
      {choice.clubs.length > 0 && (
        <View style={styles.clubs}>
          {choice.clubs.map((team, index) => (
            <View
              key={team.id}
              style={[
                styles.club,
                index > 0 && styles.clubOverlap,
                { borderColor: colors.surface },
              ]}
            >
              <TeamCircle team={team} size={CLUB_SIZE} />
            </View>
          ))}
          {choice.moreClubs > 0 && (
            <AppText variant="caption" tone="tertiary" style={styles.more}>
              {`+${choice.moreClubs}`}
            </AppText>
          )}
        </View>
      )}
      {choice.favorite && (
        <View style={[styles.pill, { backgroundColor: colors.primarySoft }]}>
          <AppText variant="captionStrong" tone="accent" numberOfLines={1}>
            {`Seu time: ${choice.favorite.name}`}
          </AppText>
        </View>
      )}
      <View style={styles.tileTick}>
        <Checkbox checked={checked} shape="round" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.xl,
  },
  hero: {
    alignItems: 'center',
    borderRadius: radius.xl,
    height: 88,
    justifyContent: 'center',
    marginBottom: spacing.lg,
    marginTop: spacing.sm,
    width: 88,
  },
  title: {
    fontSize: typography.size.title,
    fontWeight: typography.weight.heavy,
    letterSpacing: -0.5,
    marginTop: spacing.sm,
  },
  text: {
    fontSize: typography.size.md,
    lineHeight: 22,
    marginTop: spacing.sm,
  },
  cards: {
    gap: spacing.md,
    marginTop: spacing.xxl,
  },
  card: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 72,
    padding: spacing.lg,
  },
  groupCard: {
    borderStyle: 'dashed',
    borderWidth: 1.5,
  },
  cardText: {
    flex: 1,
    gap: 2,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  regions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    width: 64,
  },
  region: {
    alignItems: 'center',
    borderRadius: radius.sm,
    minWidth: 30,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.xxl,
  },
  tile: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    flexBasis: '47%',
    flexGrow: 1,
    gap: spacing.sm,
    minHeight: 132,
    padding: spacing.lg,
  },
  tileTick: {
    position: 'absolute',
    right: spacing.md,
    top: spacing.md,
  },
  clubs: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  club: {
    borderRadius: CLUB_SIZE,
    borderWidth: 2,
  },
  clubOverlap: {
    marginLeft: -spacing.sm,
  },
  more: {
    marginLeft: spacing.xs,
  },
  steps: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    marginBottom: spacing.lg,
  },
  step: {
    borderRadius: 3,
    flex: 1,
    height: 5,
  },
  stepsBeside: {
    flex: 1,
  },
  backRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  back: {
    marginBottom: spacing.lg,
  },
  footer: {
    gap: spacing.xs,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.xl,
  },
});
