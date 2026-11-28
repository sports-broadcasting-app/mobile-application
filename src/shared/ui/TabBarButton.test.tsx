import { act, fireEvent, render, screen } from '@/test/utils';
import { TabBarButton } from './TabBarButton';
import { TabIcon } from './TabIcon';

function Bar({
  focused,
  onPress = jest.fn(),
}: {
  focused: string;
  onPress?: () => void;
}) {
  return (
    <>
      {['Jogos', 'Classificação'].map((label) => (
        <TabBarButton
          key={label}
          label={label}
          icon={label === 'Jogos' ? 'jogos' : 'classificacao'}
          isFocused={label === focused}
          onPress={onPress}
        />
      ))}
    </>
  );
}

const selected = (name: string) =>
  screen.getByRole('tab', { name }).props.accessibilityState.selected;

describe('TabBarButton switching', () => {
  afterEach(() => jest.useRealTimers());

  it('switches the bar on the press, before the router does', () => {
    const onPress = jest.fn();
    render(<Bar focused="Jogos" onPress={onPress} />);
    fireEvent.press(screen.getByRole('tab', { name: 'Classificação' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(selected('Classificação')).toBe(true);
    expect(selected('Jogos')).toBe(false);
  });

  it('hands back to the router once it focuses the tab', () => {
    const { rerender } = render(<Bar focused="Jogos" />);
    fireEvent.press(screen.getByRole('tab', { name: 'Classificação' }));
    rerender(<Bar focused="Classificação" />);
    expect(selected('Classificação')).toBe(true);
    // A later router change is followed again.
    rerender(<Bar focused="Jogos" />);
    expect(selected('Jogos')).toBe(true);
  });

  it('gives up a press the router never followed', () => {
    jest.useFakeTimers();
    render(<Bar focused="Jogos" />);
    fireEvent.press(screen.getByRole('tab', { name: 'Classificação' }));
    expect(selected('Classificação')).toBe(true);
    act(() => jest.advanceTimersByTime(1500));
    expect(selected('Jogos')).toBe(true);
  });

  it('fills the pressed tab\u2019s icon at once', () => {
    render(<Bar focused="Jogos" />);
    fireEvent.press(screen.getByRole('tab', { name: 'Classificação' }));
    const icons = screen.UNSAFE_getAllByType(TabIcon);
    expect(icons.map((icon) => icon.props.active)).toEqual([false, true]);
  });
});
