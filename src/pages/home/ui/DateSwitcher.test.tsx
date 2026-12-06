import { Animated } from 'react-native';
import { fireEvent, render, screen } from '@/test/utils';
import { DAY_LAST_OFFSET, DateSwitcher } from './DateSwitcher';

const today = new Date(2026, 11, 6);
const transition = (previous: number, direction: 1 | -1 = 1) => ({
  progress: new Animated.Value(1),
  previous,
  direction,
});

describe('DateSwitcher', () => {
  it('names the day with its date and moves one day per arrow', () => {
    const onChange = jest.fn();
    render(
      <DateSwitcher
        today={today}
        offset={0}
        onChange={onChange}
        transition={transition(0)}
      />,
    );
    expect(screen.getByTestId('day-label')).toHaveTextContent(
      /Hoje\s*dom, 06\/12/,
    );
    fireEvent.press(screen.getByTestId('day-next'));
    expect(onChange).toHaveBeenLastCalledWith(1);
    fireEvent.press(screen.getByTestId('day-previous'));
    expect(onChange).toHaveBeenLastCalledWith(-1);
    // Already today: the date does nothing.
    fireEvent.press(screen.getByTestId('day-today'));
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('goes back to today from the date, and stops at the last day', () => {
    const onChange = jest.fn();
    render(
      <DateSwitcher
        today={today}
        offset={DAY_LAST_OFFSET}
        onChange={onChange}
        transition={transition(DAY_LAST_OFFSET - 1)}
      />,
    );
    expect(screen.getByTestId('day-next')).toBeDisabled();
    expect(screen.getByTestId('day-today').props.accessibilityHint).toBe(
      'Volta para hoje',
    );
    fireEvent.press(screen.getByTestId('day-today'));
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it('keeps the day that is leaving under the new one', () => {
    render(
      <DateSwitcher
        today={today}
        offset={1}
        onChange={jest.fn()}
        transition={transition(0)}
      />,
    );
    expect(screen.getByTestId('day-before')).toHaveTextContent(/Hoje/);
    expect(screen.getByTestId('day-label')).toHaveTextContent(/Amanhã/);
  });
});
