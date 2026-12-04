import { IS_STORE_BUILD } from '@/shared/config/buildInfo';

// AdMob banner units. The app IDs live in app.json (react-native-google-mobile-ads plugin).
export const BANNER_UNIT_IDS = {
  ios: 'ca-app-pub-6788179394340056/5239370807',
  android: 'ca-app-pub-6788179394340056/4828307260',
} as const;

/**
 * `real`: store builds. `test`: Google's test banner, only when asked for.
 * `off`: no SDK, no consent form, no tracking prompt, no banner.
 */
export type AdsMode = 'real' | 'test' | 'off';

/**
 * Ads run only in store builds. Development and preview builds show none,
 * unless EXPO_PUBLIC_TEST_ADS=1 (e.g. in .env.development.local) asks for
 * Google's test banner to check the layout.
 */
export function adsMode(
  storeBuild: boolean,
  testAds: string | undefined,
): AdsMode {
  if (storeBuild) return 'real';
  return testAds === '1' ? 'test' : 'off';
}

export const ADS_MODE = adsMode(
  IS_STORE_BUILD,
  process.env.EXPO_PUBLIC_TEST_ADS,
);
