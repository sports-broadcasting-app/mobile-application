import { StyleSheet, View } from 'react-native';
import * as Linking from 'expo-linking';
import { act, fireEvent, render, screen, waitFor } from '@/test/utils';
import { AppText } from './AppText';
import { BroadcasterPill } from './BroadcasterPill';
import { Card } from './Card';
import { ChannelButtons } from '@/entities/broadcast/ui/ChannelButtons';
import { Checkbox } from './Checkbox';
import { CheckRow } from './CheckRow';
import { IconButton } from './IconButton';
import { IconTile } from './IconTile';
import { SheetFrame, SHEET_DISMISS_DRAG, dismissesSheet } from './SheetFrame';
import { SportToggleRow } from './SportToggleRow';
import { SwitchRow } from './SwitchRow';
import { openLink } from '@/shared/lib/links';
import { openChannel } from '@/entities/broadcast/lib/broadcast';
import { OPENING_MS } from '@/entities/broadcast/model/useOpening';
import { lightTheme } from '@/shared/theme/theme';
import { maxFontScale, typography } from '@/shared/theme/designTokens';

jest.mock('expo-linking', () => ({
  openURL: jest.fn(() => Promise.resolve()),
}));

const flat = (style: unknown) => StyleSheet.flatten(style as never);
const styles = StyleSheet.create({ score: { fontSize: 40 } });

beforeEach(() => {
  (Linking.openURL as jest.Mock).mockClear();
});

describe('AppText', () => {
  it('takes size and weight from the variant and color from the tone', () => {
    render(
      <AppText variant="label" tone="secondary">
        Superliga
      </AppText>,
    );
    expect(flat(screen.getByText('Superliga').props.style)).toMatchObject({
      fontSize: typography.size.md,
      fontWeight: typography.weight.semibold,
      color: lightTheme.textSecondary,
    });
  });

  it('caps font scaling only when asked, and lets style win', () => {
    render(
      <AppText capped style={styles.score}>
        3 x 1
      </AppText>,
    );
    const text = screen.getByText('3 x 1');
    expect(text.props.maxFontSizeMultiplier).toBe(maxFontScale);
    expect(flat(text.props.style).fontSize).toBe(40);
  });

  it('leaves the color to the outer text when inherited', () => {
    render(<AppText tone="inherit">dentro</AppText>);
    expect(flat(screen.getByText('dentro').props.style).color).toBeUndefined();
  });
});

describe('Checkbox and CheckRow', () => {
  it('fills the box when checked', () => {
    render(<Checkbox checked />);
    const box = screen.UNSAFE_getByType(Checkbox).findByType(View);
    expect(flat(box.props.style).backgroundColor).toBe(lightTheme.primary);
  });

  it('toggles on press and says its state', () => {
    const onToggle = jest.fn();
    render(
      <CheckRow
        label="Superliga Feminina"
        detail="Seu time: Minas"
        checked={false}
        onToggle={onToggle}
        testID="row"
      />,
    );
    expect(screen.getByText('Seu time: Minas')).toBeTruthy();
    expect(screen.getByTestId('row').props.accessibilityState).toMatchObject({
      checked: false,
    });
    fireEvent.press(screen.getByTestId('row'));
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it('keeps a locked row checked and explains why', () => {
    const onToggle = jest.fn();
    render(
      <CheckRow
        label="Brasileirão"
        checked
        locked
        onToggle={onToggle}
        testID="row"
      />,
    );
    fireEvent.press(screen.getByTestId('row'));
    expect(onToggle).not.toHaveBeenCalled();
    expect(screen.getByTestId('row').props.accessibilityHint).toMatch(
      /Acompanhe outra/,
    );
  });
});

describe('SwitchRow and SportToggleRow', () => {
  it('reports the new value', () => {
    const onChange = jest.fn();
    render(
      <SwitchRow
        label="Corrida"
        detail="Domingo"
        value={false}
        onValueChange={onChange}
        accessibilityLabel="Avisar antes de Corrida"
        testID="switch"
      />,
    );
    fireEvent(screen.getByTestId('switch'), 'valueChange', true);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByText('Domingo')).toBeTruthy();
  });

  it('locks the last followed sport on', () => {
    render(
      <SportToggleRow
        sport="volei"
        name="Vôlei"
        on
        locked
        onChange={jest.fn()}
        accessibilityLabel="Acompanhar Vôlei"
      />,
    );
    expect(screen.getByTestId('follow-sport-volei').props.disabled).toBe(true);
  });
});

describe('IconTile and Card', () => {
  it('wrap their content', () => {
    render(
      <Card testID="card">
        <IconTile>
          <AppText>ícone</AppText>
        </IconTile>
      </Card>,
    );
    expect(flat(screen.getByTestId('card').props.style)).toMatchObject({
      backgroundColor: lightTheme.surface,
    });
    expect(screen.getByText('ícone')).toBeTruthy();
  });
});

describe('BroadcasterPill', () => {
  it('draws the pill in two sizes', () => {
    render(
      <>
        <BroadcasterPill name="GE TV" />
        <BroadcasterPill name="Premiere" size="md" />
      </>,
    );
    expect(
      flat(screen.getByTestId('broadcaster-pill-Premiere').props.style)
        .maxWidth,
    ).toBe(96);
    expect(
      flat(screen.getByTestId('broadcaster-pill-GE TV').props.style).maxWidth,
    ).toBeUndefined();
  });
});

describe('ChannelButtons and links', () => {
  it('says the broadcast is not known yet', () => {
    render(<ChannelButtons channels={[]} />);
    expect(screen.getByText('Transmissão a definir')).toBeTruthy();
  });

  it('opens the channel app, and disables a channel without one', () => {
    render(<ChannelButtons channels={['SporTV', 'Canal Local']} />);
    fireEvent.press(screen.getByText('Assistir no SporTV'));
    expect(Linking.openURL).toHaveBeenCalledWith(
      'https://globoplay.globo.com/',
    );
    fireEvent.press(screen.getByText('Canal Local'));
    expect(Linking.openURL).toHaveBeenCalledTimes(1);
  });

  it('says where a tapped channel goes until the app opens', () => {
    jest.useFakeTimers();
    try {
      render(<ChannelButtons channels={['SporTV']} />);
      fireEvent.press(screen.getByText('Assistir no SporTV'));
      expect(screen.getByText('Abrindo o Globoplay…')).toBeTruthy();
      expect(screen.getByTestId('channel-SporTV-busy')).toBeTruthy();
      // The other app never came up: back to the channel's name.
      act(() => jest.advanceTimersByTime(OPENING_MS));
      expect(screen.getByText('Assistir no SporTV')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('opens links and ignores a failure', async () => {
    (Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error('no app'));
    expect(() => openLink('https://example.com')).not.toThrow();
    expect(openChannel('Netflix')).toBe(true);
    expect(openChannel('Rádio')).toBe(false);
  });
});

describe('IconButton and SheetFrame', () => {
  it('is a labelled button, with the chip size padded to 44 pt', () => {
    const onPress = jest.fn();
    render(
      <IconButton
        icon="chevron-left"
        size="chip"
        accessibilityLabel="Voltar"
        testID="back"
        onPress={onPress}
      />,
    );
    const button = screen.getByLabelText('Voltar');
    expect(flat(button.props.style)).toMatchObject({ width: 36, height: 36 });
    fireEvent.press(screen.getByTestId('back'));
    expect(onPress).toHaveBeenCalled();
  });

  it('frames a sheet and closes from its backdrop', () => {
    const onClose = jest.fn();
    render(
      <SheetFrame visible onClose={onClose} testID="sheet">
        <AppText>conteúdo</AppText>
      </SheetFrame>,
    );
    expect(screen.getByText('conteúdo')).toBeTruthy();
    // Hidden from screen readers: the sheet is the accessibility modal.
    fireEvent.press(
      screen.getByTestId('sheet-backdrop', { includeHiddenElements: true }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('slides out before it leaves the tree', async () => {
    const { rerender } = render(
      <SheetFrame visible onClose={jest.fn()} testID="sheet">
        <AppText>conteúdo</AppText>
      </SheetFrame>,
    );
    rerender(
      <SheetFrame visible={false} onClose={jest.fn()} testID="sheet">
        <AppText>conteúdo</AppText>
      </SheetFrame>,
    );
    // Still drawn while it slides down, then gone.
    expect(screen.getByText('conteúdo')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('conteúdo')).toBeNull());
  });

  it('closes on a long drag or a flick of the handle, not a nudge', () => {
    expect(dismissesSheet(SHEET_DISMISS_DRAG + 1, 0)).toBe(true);
    expect(dismissesSheet(20, 1.5)).toBe(true);
    expect(dismissesSheet(20, 0.2)).toBe(false);
  });
});
