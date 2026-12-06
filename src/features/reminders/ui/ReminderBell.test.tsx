import { AccessibilityInfo, Animated } from 'react-native';
import { act, render, screen } from '@/test/utils';
import { ReminderBell } from './ReminderBell';

/** The opacity a layer ends with, its style flattened. */
const opacityOf = (testID: string): unknown => {
  const node = screen.getByTestId(testID, { includeHiddenElements: true });
  const style = [node.props.style].flat(Infinity);
  return Object.assign({}, ...style).opacity;
};

describe('ReminderBell', () => {
  let timing: jest.SpyInstance;

  beforeEach(() => {
    timing = jest.spyOn(Animated, 'timing');
  });
  afterEach(() => {
    timing.mockRestore();
    jest.restoreAllMocks();
  });

  it('shows the outline when off and the filled bell with its marks when on', () => {
    const { rerender } = render(<ReminderBell on={false} animate={false} />);
    expect(opacityOf('reminder-bell-outline')).toBe(1);
    expect(opacityOf('reminder-bell-filled')).toBe(0);
    expect(opacityOf('reminder-bell-waves')).toBe(0);
    rerender(<ReminderBell on animate={false} />);
    expect(opacityOf('reminder-bell-outline')).toBe(0);
    expect(opacityOf('reminder-bell-filled')).toBe(1);
    expect(opacityOf('reminder-bell-waves')).toBe(1);
  });

  it('does not move when the stored choice loads', () => {
    const { rerender } = render(<ReminderBell on={false} animate={false} />);
    rerender(<ReminderBell on animate={false} />);
    expect(timing).not.toHaveBeenCalled();
    expect(opacityOf('reminder-bell-filled')).toBe(1);
  });

  it('rings once when the user turns it on, and settles when turned off', async () => {
    const { rerender } = render(<ReminderBell on={false} animate />);
    // Reduce motion is read once at mount.
    await act(async () => {});
    rerender(<ReminderBell on animate />);
    const durations = timing.mock.calls.map(([, config]) => config.duration);
    expect(durations).toEqual(expect.arrayContaining([150, 700]));
    expect(
      timing.mock.calls.every(([, config]) => config.useNativeDriver === true),
    ).toBe(true);

    timing.mockClear();
    rerender(<ReminderBell on={false} animate />);
    expect(timing.mock.calls.map(([, config]) => config.duration)).toEqual([
      300, 300,
    ]);
  });

  it('only cross-fades with Reduce motion on', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(true);
    const { rerender } = render(<ReminderBell on={false} animate />);
    await act(async () => {});
    rerender(<ReminderBell on animate />);
    expect(timing.mock.calls.map(([, config]) => config.duration)).toEqual([
      150,
    ]);
  });
});
