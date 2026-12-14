import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { SheetFrame } from '@/shared/ui/SheetFrame';
import { Match, Team } from '@/shared/api/snapshot';
import { openLink } from '@/shared/lib/links';
import {
  getChannelUrl,
  openingLabel,
} from '@/entities/broadcast/lib/broadcast';
import { useOpening } from '@/entities/broadcast/model/useOpening';
import { getTeamName } from '@/shared/lib/teamName';
import { spacing } from '@/shared/theme/designTokens';
import { SHARE_ICON } from '@/shared/ui/shareIcon';

interface WatchSheetProps {
  match: Match | null;
  homeTeam?: Team | undefined;
  awayTeam?: Team | undefined;
  onClose: () => void;
  onDetails: (match: Match) => void;
  /** Shares the game (the Home wires the share feature in). */
  onShare?: ((match: Match) => void) | undefined;
}

/**
 * How long the sheet stays with "Abrindo o Globoplay…" before it closes:
 * long enough to read where the tap goes.
 */
export const CLOSE_AFTER_OPEN_MS = 900;

/**
 * Bottom sheet shown when a match is tapped: offers to open the app of each
 * broadcaster (via its universal link) or to see the match detail.
 */
export function WatchSheet({
  match: picked,
  homeTeam: pickedHome,
  awayTeam: pickedAway,
  onClose,
  onDetails,
  onShare,
}: WatchSheetProps) {
  const visible = picked !== null;
  // The sheet slides out after it is closed: it keeps showing the game it
  // was opened for until it is gone, not an empty "no channel" sheet.
  const last = useRef({
    match: picked,
    homeTeam: pickedHome,
    awayTeam: pickedAway,
  });
  if (picked) {
    last.current = {
      match: picked,
      homeTeam: pickedHome,
      awayTeam: pickedAway,
    };
  }
  const { match, homeTeam, awayTeam } = last.current;
  const { opening, start } = useOpening();
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (closing.current) clearTimeout(closing.current);
    },
    [],
  );

  const channels = (match?.channels ?? []).map((name) => ({
    name,
    url: getChannelUrl(name),
  }));
  const hasApp = channels.some((channel) => channel.url !== null);

  const title = !match
    ? ''
    : homeTeam && awayTeam
      ? `${getTeamName(homeTeam.name)} x ${getTeamName(awayTeam.name)}`
      : 'Jogo';

  const message =
    channels.length === 0
      ? 'A transmissão deste jogo ainda não foi definida.'
      : hasApp
        ? 'Quer abrir o app onde o jogo vai passar?'
        : `Este jogo passa em ${channels.map((c) => c.name).join(' e ')}.`;

  const open = (name: string, url: string) => {
    start(name);
    openLink(url);
    if (closing.current) clearTimeout(closing.current);
    closing.current = setTimeout(() => {
      closing.current = null;
      onClose();
    }, CLOSE_AFTER_OPEN_MS);
  };

  return (
    <SheetFrame
      visible={visible}
      onClose={onClose}
      testID="watch-sheet"
      style={styles.sheet}
    >
      <AppText variant="heading">{title}</AppText>
      <AppText variant="body" tone="secondary" style={styles.message}>
        {message}
      </AppText>

      {channels.map(({ name, url }) =>
        url ? (
          <Button
            key={name}
            label={opening === name ? openingLabel(name) : `Abrir ${name}`}
            icon="open-in-app"
            busy={opening === name}
            testID={`watch-open-${name}`}
            onPress={() => open(name, url)}
          />
        ) : (
          <Button
            key={name}
            label={`${name} (sem app)`}
            icon="television-classic"
            disabled
          />
        ),
      )}

      <Button
        label="Ver detalhes do jogo"
        variant="secondary"
        testID="watch-details"
        onPress={() => {
          if (match) onDetails(match);
        }}
      />

      {onShare && (
        <Button
          label="Compartilhar jogo"
          variant="secondary"
          icon={SHARE_ICON}
          testID="watch-share"
          onPress={() => {
            if (match) onShare(match);
          }}
        />
      )}

      <Button
        label="Cancelar"
        variant="plain"
        testID="watch-cancel"
        onPress={onClose}
      />
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  sheet: {
    gap: spacing.sm,
  },
  message: {
    marginBottom: spacing.sm,
  },
});
