import { AccessibilityInfo, Animated } from 'react-native';
import { Path } from 'react-native-svg';
import { act, render, screen } from '@/test/utils';
import { TAB_ICON_TEAR_MS, TabIcon } from './TabIcon';
import { TAB_ICON_PATHS } from './tabIconPaths';

const colors = {
  inactiveColor: '#374151',
  activeColor: '#16a34a',
  hole: '#dcfce7',
  paper: '#ffffff',
};

const paths = () =>
  screen.UNSAFE_getAllByType(Path).map((path) => ({
    d: path.props.d,
    fill: path.props.fill,
    stroke: path.props.stroke,
  }));

describe('TabIcon', () => {
  afterEach(() => jest.restoreAllMocks());

  it('draws the outline in the inactive ink', () => {
    render(
      <TabIcon name="classificacao" active={false} size={26} {...colors} />,
    );
    const drawn = paths();
    expect(drawn).toContainEqual({
      d: TAB_ICON_PATHS.classificacao.outline.frame,
      fill: 'none',
      stroke: colors.inactiveColor,
    });
    expect(drawn.map((p) => p.d)).toContain(
      TAB_ICON_PATHS.classificacao.outline.play,
    );
  });

  it('draws the filled layers with the play in the lens color', () => {
    render(<TabIcon name="jogos" active size={26} {...colors} />);
    const drawn = paths();
    expect(drawn).toContainEqual(
      expect.objectContaining({
        d: TAB_ICON_PATHS.jogos.page,
        fill: colors.activeColor,
      }),
    );
    expect(drawn).toContainEqual(
      expect.objectContaining({
        d: TAB_ICON_PATHS.jogos.play,
        fill: colors.hole,
      }),
    );
  });

  it('moves only when the tab becomes active', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    const { rerender } = render(
      <TabIcon name="configuracoes" active size={26} {...colors} />,
    );
    await act(async () => {});
    // Already active on mount: no motion.
    expect(timing).not.toHaveBeenCalled();
    rerender(
      <TabIcon name="configuracoes" active={false} size={26} {...colors} />,
    );
    rerender(<TabIcon name="configuracoes" active size={26} {...colors} />);
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0]![1]).toMatchObject({
      toValue: 1,
      useNativeDriver: true,
    });
  });

  it('only switches with Reduce motion on', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(true);
    const timing = jest.spyOn(Animated, 'timing');
    const { rerender } = render(
      <TabIcon name="jogos" active={false} size={26} {...colors} />,
    );
    await act(async () => {});
    rerender(<TabIcon name="jogos" active size={26} {...colors} />);
    expect(timing).not.toHaveBeenCalled();
    expect(screen.getByTestId('tab-icon-jogos')).toBeTruthy();
  });

  it('tears the calendar’s old page off, hidden once at rest', () => {
    render(<TabIcon name="jogos" active size={26} {...colors} />);
    expect(paths()).toContainEqual({
      d: TAB_ICON_PATHS.jogos.sheet,
      fill: colors.paper,
      stroke: colors.inactiveColor,
    });
    expect(screen.getByTestId('tab-icon-sheet')).toHaveStyle({ opacity: 0 });
  });

  it('gives the calendar the longer motion', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(false);
    const timing = jest.spyOn(Animated, 'timing');
    const { rerender } = render(
      <TabIcon name="jogos" active={false} size={26} {...colors} />,
    );
    await act(async () => {});
    rerender(<TabIcon name="jogos" active size={26} {...colors} />);
    expect(timing.mock.calls[0]![1]).toMatchObject({
      duration: TAB_ICON_TEAR_MS,
      useNativeDriver: true,
    });
  });
});
