import { buildPlan } from './build';

describe('native builds command', () => {
  it('builds iOS then Android for the store, in each store’s version folder', () => {
    expect(
      buildPlan([], '1.6.1').map((s) => [s.platform, s.profile, s.output]),
    ).toEqual([
      ['ios', 'production', 'builds/app-store/1.6.1/onde-passa-1.6.1.ipa'],
      ['android', 'production', 'builds/play-store/1.6.1/onde-passa-1.6.1.aab'],
    ]);
  });

  it('builds one platform, and the Android test APK with --preview', () => {
    const [ios] = buildPlan(['ios'], '1.7.0');
    expect(ios?.args).toEqual([
      'build',
      '--platform',
      'ios',
      '--profile',
      'production',
      '--local',
      '--non-interactive',
      '--output',
      'builds/app-store/1.7.0/onde-passa-1.7.0.ipa',
    ]);
    expect(buildPlan(['android', '--preview'], '1.7.0')[0]).toMatchObject({
      profile: 'preview',
      output: 'builds/play-store/1.7.0/onde-passa-1.7.0.apk',
    });
  });

  it('refuses an unknown target', () => {
    expect(() => buildPlan(['web'], '1.7.0')).toThrow('Unknown target');
  });
});
