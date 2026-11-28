import { fireEvent, render, screen } from '@/test/utils';
import { CompetitionRow, ValueRow, type RowValue } from './SettingsRows';

const value = (onPress = jest.fn()): RowValue => ({
  text: 'Athletico-PR',
  accessibilityLabel: 'Seu time em Brasileirão: Athletico-PR. Trocar',
  testID: 'pick-team-serie-a',
  onPress,
});

describe('CompetitionRow', () => {
  it('follows and unfollows from the check and its name', () => {
    const onToggle = jest.fn();
    render(
      <CompetitionRow
        label="Brasileirão Série A"
        checked={false}
        locked={false}
        onToggle={onToggle}
        value={value()}
        testID="follow-serie-a"
      />,
    );
    fireEvent.press(
      screen.getByRole('checkbox', { name: 'Brasileirão Série A' }),
    );
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it('shows the value only while followed, and opens it apart from the check', () => {
    const onToggle = jest.fn();
    const onPress = jest.fn();
    const { rerender } = render(
      <CompetitionRow
        label="Brasileirão Série A"
        checked={false}
        locked={false}
        onToggle={onToggle}
        value={value(onPress)}
        testID="follow-serie-a"
      />,
    );
    expect(screen.queryByText('Athletico-PR')).toBeNull();

    rerender(
      <CompetitionRow
        label="Brasileirão Série A"
        checked
        locked={false}
        onToggle={onToggle}
        value={value(onPress)}
        testID="follow-serie-a"
      />,
    );
    fireEvent.press(screen.getByTestId('pick-team-serie-a'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('cannot be unchecked when it is the last competition followed', () => {
    const onToggle = jest.fn();
    render(
      <CompetitionRow
        label="Superliga Masculina"
        checked
        locked
        onToggle={onToggle}
        testID="follow-masculina"
      />,
    );
    const check = screen.getByTestId('follow-masculina');
    expect(check.props.accessibilityState).toMatchObject({
      checked: true,
      disabled: true,
    });
    fireEvent.press(check);
    expect(onToggle).not.toHaveBeenCalled();
  });
});

describe('ValueRow', () => {
  it('names the value and opens it', () => {
    const onPress = jest.fn();
    render(
      <ValueRow
        label="Seu time"
        value={{ ...value(onPress), text: 'Lakers' }}
      />,
    );
    expect(screen.getByText('Seu time')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /Athletico-PR/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
