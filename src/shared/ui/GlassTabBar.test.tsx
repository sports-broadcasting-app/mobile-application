import { Platform, StyleSheet, View } from 'react-native';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { AppText } from './AppText';
import { fireEvent, render, screen } from '@/test/utils';
import { lightTheme } from '@/shared/theme/theme';
import {
  GlassTabBar,
  TAB_BAR_HEIGHT,
  tabBarBottom,
  useTabBarSpace,
} from './GlassTabBar';
import { GlassSurface, glassMaterial } from './GlassSurface';
import { lensColor, TabBarButton } from './TabBarButton';
import { TabIcon } from './TabIcon';

jest.mock('expo-glass-effect', () => {
  const { View: MockView } = jest.requireActual('react-native');
  return {
    GlassView: (props: object) => <MockView {...props} testID="glass-view" />,
    isLiquidGlassAvailable: jest.fn(() => false),
  };
});

jest.mock('expo-blur', () => {
  const { View: MockView } = jest.requireActual('react-native');
  return {
    BlurView: (props: object) => <MockView testID="blur-view" {...props} />,
  };
});

const liquidGlass = jest.mocked(isLiquidGlassAvailable);
/** The opacity of a tab's name (it fades and grows on the switch). */
const nameOpacity = (name: string) =>
  flat(
    screen.getByTestId(`tab-label-${name}`, { includeHiddenElements: true })
      .props.style,
  ).opacity;
const flat = (style: unknown) => StyleSheet.flatten(style as never) ?? {};

describe('TabBarButton', () => {
  it('shows only the icon on an inactive tab, named for screen readers', () => {
    render(<TabBarButton label="Classificação" icon="jogos" />);
    expect(
      screen.getByRole('tab', { name: 'Classificação', selected: false }),
    ).toBeTruthy();
    // The name is there for the animation, but transparent.
    expect(nameOpacity('Classificação')).toBe(0);
  });

  it('shows the name and the filled icon in primary on the active tab', () => {
    render(<TabBarButton label="Jogos" icon="jogos" isFocused />);
    expect(
      screen.getByRole('tab', { name: 'Jogos', selected: true }),
    ).toBeTruthy();
    expect(nameOpacity('Jogos')).toBe(1);
    expect(screen.UNSAFE_getByType(TabIcon).props).toMatchObject({
      name: 'jogos',
      active: true,
      activeColor: lightTheme.primary,
      // Light primarySoft is opaque: the play is drawn in it as is.
      hole: lightTheme.primarySoft,
    });
  });

  it('tints the outline icon with the control color when inactive', () => {
    render(<TabBarButton label="Jogos" icon="jogos" />);
    expect(screen.UNSAFE_getByType(TabIcon).props).toMatchObject({
      active: false,
      inactiveColor: lightTheme.controlText,
    });
  });

  it('lets inactive tabs share the width while the active one fits its name', () => {
    render(
      <>
        <TabBarButton label="Jogos" icon="jogos" isFocused />
        <TabBarButton label="Classificação" icon="jogos" />
      </>,
    );
    const slot = (name: string) =>
      flat(
        screen.getByTestId(`tab-slot-${name}`, { includeHiddenElements: true })
          .props.style,
      );
    expect(slot('Classificação').flexGrow).toBe(1);
    expect(slot('Jogos').flexGrow).toBe(0);
  });

  it('passes presses and long presses on', () => {
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    render(
      <TabBarButton
        label="Jogos"
        icon="jogos"
        onPress={onPress}
        onLongPress={onLongPress}
      />,
    );
    fireEvent.press(screen.getByRole('tab'));
    fireEvent(screen.getByRole('tab'), 'longPress');
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });
});

describe('GlassTabBar', () => {
  it('floats a little into the bottom inset, never closer than 12', () => {
    expect(tabBarBottom(34)).toBe(26);
    expect(tabBarBottom(0)).toBe(12);
  });

  it('sits over the screens as a wide tab list', () => {
    render(
      <GlassTabBar>
        <TabBarButton label="Jogos" icon="jogos" />
      </GlassTabBar>,
    );
    expect(
      screen.UNSAFE_getByProps({ accessibilityRole: 'tablist' }),
    ).toBeTruthy();
    // The test safe area has a 34 pt home indicator.
    const dock = screen.UNSAFE_getByProps({ pointerEvents: 'box-none' });
    expect(flat(dock.props.style)).toMatchObject({
      position: 'absolute',
      bottom: 26,
      // As wide as the screen less 20 pt on each side.
      left: 20,
      right: 20,
    });
  });

  it('leaves room at the end of the scroll for the bar', () => {
    function Probe() {
      return <AppText>{String(useTabBarSpace())}</AppText>;
    }
    render(<Probe />);
    expect(screen.getByText(String(26 + TAB_BAR_HEIGHT + 16))).toBeTruthy();
  });
});

describe('GlassSurface', () => {
  const os = Platform.OS;
  const version = Platform.Version;

  afterEach(() => {
    Platform.OS = os;
    Object.defineProperty(Platform, 'Version', { value: version });
    liquidGlass.mockReturnValue(false);
  });

  const onAndroid = (api: number) => {
    Platform.OS = 'android';
    Object.defineProperty(Platform, 'Version', { value: api });
  };

  it('uses Liquid Glass on iOS 26', () => {
    Platform.OS = 'ios';
    liquidGlass.mockReturnValue(true);
    expect(glassMaterial()).toBe('liquid-glass');
    render(<GlassSurface />);
    expect(screen.getByTestId('glass-view').props.colorScheme).toBe('light');
  });

  it('blurs on older iOS and on Android 12+, with the theme glass fill', () => {
    Platform.OS = 'ios';
    expect(glassMaterial()).toBe('blur');
    onAndroid(33);
    expect(glassMaterial()).toBe('blur');
    const target = { current: null };
    render(<GlassSurface blurTarget={target} />);
    expect(screen.getByTestId('blur-view').props.blurTarget).toBe(target);
    const fills = screen
      .UNSAFE_getAllByType(View)
      .map((view) => flat(view.props.style).backgroundColor);
    expect(fills).toContain(lightTheme.glass);
  });

  it('asks Android for no blur when there is nothing to blur', () => {
    onAndroid(33);
    render(<GlassSurface />);
    expect(screen.getByTestId('blur-view').props).toMatchObject({
      blurMethod: 'none',
    });
    expect(screen.getByTestId('blur-view').props.blurTarget).toBeUndefined();
  });

  it('falls back to the plain surface below Android 12', () => {
    onAndroid(30);
    expect(glassMaterial()).toBe('solid');
    render(<GlassSurface />);
    expect(screen.queryByTestId('blur-view')).toBeNull();
    expect(flat(screen.getByTestId('glass-surface').props.style)).toMatchObject(
      {
        backgroundColor: lightTheme.surface,
      },
    );
  });
});

describe('lensColor', () => {
  it('keeps an opaque lens and lays a translucent one over the surface', () => {
    expect(lensColor('#dcfce7', '#ffffff')).toBe('#dcfce7');
    // Dark theme: green at 14% over #141d2e.
    expect(lensColor('rgba(34, 197, 94, 0.14)', '#141d2e')).toBe('#163535');
  });
});
