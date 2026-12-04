import { adsMode } from './ads';

describe('adsMode', () => {
  it('runs real ads only in store builds', () => {
    expect(adsMode(true, undefined)).toBe('real');
    expect(adsMode(true, '1')).toBe('real');
  });

  it('turns ads off in development and preview builds', () => {
    expect(adsMode(false, undefined)).toBe('off');
    expect(adsMode(false, '0')).toBe('off');
  });

  it('shows the test banner when EXPO_PUBLIC_TEST_ADS=1', () => {
    expect(adsMode(false, '1')).toBe('test');
  });
});
