import { Platform, Switch } from 'react-native';
import { fireEvent, render, screen } from '@/test/utils';
import { ThemedSwitch } from './ThemedSwitch';
import { lightTheme } from '@/shared/theme/theme';

describe('ThemedSwitch', () => {
  const original = Platform.OS;

  afterEach(() => {
    Platform.OS = original;
  });

  it('is the native switch on iOS, with the primary track when on', () => {
    Platform.OS = 'ios';
    render(<ThemedSwitch testID="switch" value />);
    expect(screen.UNSAFE_getByType(Switch).props.trackColor).toEqual({
      true: lightTheme.primary,
    });
  });

  it('draws the iOS switch on Android, and flips it on a tap', () => {
    Platform.OS = 'android';
    const onValueChange = jest.fn();
    render(
      <ThemedSwitch
        testID="switch"
        accessibilityLabel="Avisar antes dos jogos"
        value={false}
        onValueChange={onValueChange}
      />,
    );
    expect(screen.UNSAFE_queryByType(Switch)).toBeNull();
    const toggle = screen.getByRole('switch', {
      name: 'Avisar antes dos jogos',
    });
    expect(toggle).not.toBeChecked();
    fireEvent.press(toggle);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('does not flip a disabled switch', () => {
    Platform.OS = 'android';
    const onValueChange = jest.fn();
    render(
      <ThemedSwitch
        testID="switch"
        value
        disabled
        onValueChange={onValueChange}
      />,
    );
    const toggle = screen.getByTestId('switch');
    expect(toggle).toBeChecked();
    fireEvent.press(toggle);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
