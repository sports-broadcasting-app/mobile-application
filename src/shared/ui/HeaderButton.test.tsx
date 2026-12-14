import { Platform, StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@/test/utils';
import { HEADER_BUTTON_SIZE, HeaderButton } from './HeaderButton';

describe('HeaderButton', () => {
  const original = Platform.OS;

  afterEach(() => {
    Platform.OS = original;
  });

  it('draws the round bubble on Android, as iOS shows its glass one', () => {
    Platform.OS = 'android';
    const onPress = jest.fn();
    render(
      <HeaderButton
        icon="chevron-left"
        accessibilityLabel="Voltar"
        onPress={onPress}
      />,
    );
    const button = screen.getByRole('button', { name: 'Voltar' });
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({
      width: HEADER_BUTTON_SIZE,
      height: HEADER_BUTTON_SIZE,
    });
    fireEvent.press(button);
    expect(onPress).toHaveBeenCalled();
  });

  it('leaves the bubble to iOS', () => {
    Platform.OS = 'ios';
    render(
      <HeaderButton
        icon="export-variant"
        accessibilityLabel="Compartilhar"
        onPress={jest.fn()}
      />,
    );
    const style = StyleSheet.flatten(
      screen.getByRole('button', { name: 'Compartilhar' }).props.style,
    );
    expect(style?.width).toBeUndefined();
  });
});
