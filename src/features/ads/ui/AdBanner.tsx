import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  BannerAd,
  BannerAdSize,
  TestIds,
} from 'react-native-google-mobile-ads';
import { useAds } from '../model/AdsContext';
import { ADS_MODE, BANNER_UNIT_IDS } from '../config/ads';
import { spacing } from '@/shared/theme/designTokens';

// Real ads only in store builds: tapping a real ad in development or on a
// preview build counts as invalid traffic and can get the AdMob account banned.
// Those builds show no ads at all (ADS_MODE 'off'), or Google's test banner.
const UNIT_ID =
  ADS_MODE === 'real'
    ? Platform.select({
        ios: BANNER_UNIT_IDS.ios,
        default: BANNER_UNIT_IDS.android,
      })
    : TestIds.ADAPTIVE_BANNER;

// Anchored adaptive: full width with a short fixed height (a strip). It lives at
// the end of the scrolling content, above the space the tab screens leave for
// the floating glass tab bar, so the bar never covers it (AdMob forbids that).
// `marginTop: 'auto'` keeps it there when the content is shorter than the
// screen, as long as the content container has `flexGrow: 1`.
export function AdBanner() {
  const { adsReady } = useAds();
  const [failed, setFailed] = useState(false);

  if (ADS_MODE === 'off' || !adsReady || failed) return null;

  return (
    <View style={styles.container} testID="ad-banner">
      <BannerAd
        unitId={UNIT_ID}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={(error) => {
          console.warn('Ad failed to load:', error.message);
          setFailed(true);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginTop: 'auto',
    paddingTop: spacing.lg,
  },
});
