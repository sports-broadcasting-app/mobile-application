import type {
  FlexWidgetStyle,
  TextWidgetStyle,
} from 'react-native-android-widget';

/**
 * The Android widgets' palette and styles. Widgets are drawn by the launcher
 * from a description, outside the app's theme context: the colors are the
 * app's tokens (theme.ts), written here as data, as the library wants them.
 */
type Hex = `#${string}`;

export interface WidgetPalette {
  surface: Hex;
  text: Hex;
  text2: Hex;
  text3: Hex;
  primary: Hex;
  channel: Hex;
  live: Hex;
  divider: Hex;
}

export const LIGHT: WidgetPalette = {
  surface: '#ffffff',
  text: '#111827',
  text2: '#6b7280',
  text3: '#9ca3af',
  primary: '#16a34a',
  channel: '#15803d',
  live: '#dc2626',
  divider: '#f1f5f9',
};

export const DARK: WidgetPalette = {
  surface: '#141d2e',
  text: '#f1f5f9',
  text2: '#8b94a6',
  text3: '#64748b',
  primary: '#22c55e',
  channel: '#4ade80',
  live: '#ef4444',
  divider: '#1b2740',
};

const WHITE: Hex = '#ffffff';
const FALLBACK_TEAM: Hex = '#1e40af';

const isHex = (color: string): color is Hex => /^#[0-9a-f]{6}$/i.test(color);

/** A team color from the payload, as the library's color type. */
export const teamHex = (color: string): Hex =>
  isHex(color) ? color : FALLBACK_TEAM;

/** Material widget corners (system default on Android 12+). */
const RADIUS = 24;

export const widgetStyles = (p: WidgetPalette) => ({
  root: {
    height: 'match_parent',
    width: 'match_parent',
    backgroundColor: p.surface,
    borderRadius: RADIUS,
    padding: 14,
    flexDirection: 'column',
  } satisfies FlexWidgetStyle,
  header: {
    width: 'match_parent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  } satisfies FlexWidgetStyle,
  headerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: p.text,
  } satisfies TextWidgetStyle,
  headerDetail: {
    fontSize: 11,
    color: p.text2,
  } satisfies TextWidgetStyle,
  row: {
    width: 'match_parent',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  } satisfies FlexWidgetStyle,
  time: {
    fontSize: 12,
    fontWeight: '700',
    color: p.text,
  } satisfies TextWidgetStyle,
  timeLive: {
    fontSize: 12,
    fontWeight: '700',
    color: p.live,
  } satisfies TextWidgetStyle,
  timeBox: { width: 44 } satisfies FlexWidgetStyle,
  title: {
    fontSize: 12,
    fontWeight: '600',
    color: p.text,
  } satisfies TextWidgetStyle,
  titleBox: { flex: 1, marginRight: 8 } satisfies FlexWidgetStyle,
  channel: {
    fontSize: 11,
    fontWeight: '700',
    color: p.channel,
  } satisfies TextWidgetStyle,
  favorite: { fontSize: 11, color: p.primary } satisfies TextWidgetStyle,
  empty: { fontSize: 12, color: p.text2 } satisfies TextWidgetStyle,
  live: {
    fontSize: 10,
    fontWeight: '800',
    color: p.live,
  } satisfies TextWidgetStyle,
  teams: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  } satisfies FlexWidgetStyle,
  versus: {
    fontSize: 11,
    color: p.text3,
    marginHorizontal: 4,
  } satisfies TextWidgetStyle,
  bigTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: p.text,
  } satisfies TextWidgetStyle,
  when: {
    fontSize: 12,
    color: p.text2,
    marginTop: 2,
  } satisfies TextWidgetStyle,
  score: {
    fontSize: 22,
    fontWeight: '800',
    color: p.text,
  } satisfies TextWidgetStyle,
  spacer: { flex: 1 } satisfies FlexWidgetStyle,
});

/** A team as a colored circle with its code, like the app's TeamCircle. */
export const circle = (color: string, size: number) =>
  ({
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: teamHex(color),
    alignItems: 'center',
    justifyContent: 'center',
  }) satisfies FlexWidgetStyle;

export const circleText = (size: number) =>
  ({
    fontSize: Math.round(size * 0.32),
    fontWeight: '800',
    color: WHITE,
  }) satisfies TextWidgetStyle;
