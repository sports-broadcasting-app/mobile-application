import { act, fireEvent, render, screen } from '@/test/utils';
import { AdsConsent } from 'react-native-google-mobile-ads';
import { AdBanner } from './AdBanner';
import { AdsProvider, AdsStarter } from '../model/AdsContext';

let mockMode = 'test';
jest.mock('../config/ads', () => ({
  BANNER_UNIT_IDS: { ios: 'ios-unit', android: 'android-unit' },
  get ADS_MODE() {
    return mockMode;
  },
}));

const getConsentInfo = AdsConsent.getConsentInfo as jest.Mock;

function renderWithAds() {
  return render(
    <AdsProvider>
      <AdsStarter />
      <AdBanner />
    </AdsProvider>,
  );
}

describe('AdBanner', () => {
  beforeEach(() => {
    mockMode = 'test';
    getConsentInfo.mockResolvedValue({ canRequestAds: true });
  });

  it('shows nothing and asks nothing in test builds (ads off)', async () => {
    mockMode = 'off';
    (AdsConsent.gatherConsent as jest.Mock).mockClear();
    renderWithAds();
    await act(async () => {});
    expect(screen.queryByTestId('ad-banner')).toBeNull();
    expect(AdsConsent.gatherConsent).not.toHaveBeenCalled();
  });

  it('shows the test banner when asked for, once ads are ready', async () => {
    renderWithAds();
    const banner = await screen.findByTestId('banner-ad');
    expect(banner.props.unitId).toBe('test-adaptive-banner');
  });

  it('shows nothing before the ads SDK is ready', () => {
    render(<AdBanner />);
    expect(screen.queryByTestId('ad-banner')).toBeNull();
  });

  it('shows nothing when there is no consent', async () => {
    getConsentInfo.mockResolvedValue({ canRequestAds: false });
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    renderWithAds();
    await act(async () => {});
    expect(screen.queryByTestId('ad-banner')).toBeNull();
  });

  it('collapses when the ad fails to load', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    renderWithAds();
    fireEvent(
      await screen.findByTestId('banner-ad'),
      'adFailedToLoad',
      new Error('No ad to show'),
    );
    expect(screen.queryByTestId('ad-banner')).toBeNull();
  });
});
