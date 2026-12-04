import { AppState, Text } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { AdsProvider, AdsStarter, useAds } from './AdsContext';
import { startAds } from '../api/ads';

jest.mock('../api/ads', () => ({ startAds: jest.fn() }));

let mockMode = 'test';
jest.mock('../config/ads', () => ({
  get ADS_MODE() {
    return mockMode;
  },
}));

const mockStartAds = startAds as jest.Mock;

function Ready() {
  return <Text>{useAds().adsReady ? 'ready' : 'waiting'}</Text>;
}

describe('AdsProvider and AdsStarter', () => {
  let onChange: ((state: string) => void) | undefined;

  beforeEach(() => {
    jest.clearAllMocks();
    mockMode = 'test';
    onChange = undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _type: string,
      listener: (state: string) => void,
    ) => {
      onChange = listener;
      return { remove: jest.fn() };
    }) as unknown as typeof AppState.addEventListener);
  });

  afterEach(() => jest.restoreAllMocks());

  it('does not start ads until AdsStarter mounts', () => {
    render(
      <AdsProvider>
        <Ready />
      </AdsProvider>,
    );
    expect(mockStartAds).not.toHaveBeenCalled();
    expect(screen.getByText('waiting')).toBeTruthy();
  });

  it('starts ads when AdsStarter mounts', async () => {
    mockStartAds.mockResolvedValue(true);
    render(
      <AdsProvider>
        <AdsStarter />
        <Ready />
      </AdsProvider>,
    );
    expect(await screen.findByText('ready')).toBeTruthy();
    expect(mockStartAds).toHaveBeenCalledTimes(1);
  });

  it('never starts ads in test builds (ads off)', async () => {
    mockMode = 'off';
    render(
      <AdsProvider>
        <AdsStarter />
        <Ready />
      </AdsProvider>,
    );
    await act(async () => onChange?.('active'));
    expect(mockStartAds).not.toHaveBeenCalled();
    expect(screen.getByText('waiting')).toBeTruthy();
  });

  it('tries again when the app comes back to the foreground', async () => {
    mockStartAds.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(
      <AdsProvider>
        <AdsStarter />
        <Ready />
      </AdsProvider>,
    );
    await act(async () => {});
    expect(screen.getByText('waiting')).toBeTruthy();

    await act(async () => onChange?.('active'));
    expect(await screen.findByText('ready')).toBeTruthy();
    expect(mockStartAds).toHaveBeenCalledTimes(2);
  });
});
