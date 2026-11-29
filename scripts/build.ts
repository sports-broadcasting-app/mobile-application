import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Local store builds of the native apps, one after the other (they share
 * the machine), each saved in its store's folder for the version:
 *
 *   yarn build:ios       → builds/app-store/<version>/onde-passa-<version>.ipa
 *   yarn build:android   → builds/play-store/<version>/onde-passa-<version>.aab
 *   yarn build:apps      → both
 *
 * `--preview` builds the Android test APK (EAS profile "preview") instead
 * of the store bundle. The version comes from app.json.
 */

export type Platform = 'ios' | 'android';

export interface BuildStep {
  platform: Platform;
  profile: 'production' | 'preview';
  output: string;
  args: string[];
}

export function buildPlan(argv: string[], version: string): BuildStep[] {
  const preview = argv.includes('--preview');
  const target = argv.find((arg) => !arg.startsWith('--')) ?? 'all';
  if (!['ios', 'android', 'all'].includes(target)) {
    throw new Error(`Unknown target "${target}": use ios, android or all`);
  }
  const platforms: Platform[] =
    target === 'all'
      ? ['ios', 'android']
      : target === 'ios'
        ? ['ios']
        : ['android'];
  return platforms.map((platform) => {
    const profile =
      preview && platform === 'android' ? 'preview' : 'production';
    const store = platform === 'ios' ? 'app-store' : 'play-store';
    const extension =
      platform === 'ios' ? 'ipa' : profile === 'preview' ? 'apk' : 'aab';
    const output = `builds/${store}/${version}/onde-passa-${version}.${extension}`;
    return {
      platform,
      profile,
      output,
      args: [
        'build',
        '--platform',
        platform,
        '--profile',
        profile,
        '--local',
        '--non-interactive',
        '--output',
        output,
      ],
    };
  });
}

function appVersion(): string {
  const config: unknown = JSON.parse(readFileSync('app.json', 'utf8'));
  const version =
    typeof config === 'object' &&
    config !== null &&
    'expo' in config &&
    typeof config.expo === 'object' &&
    config.expo !== null &&
    'version' in config.expo &&
    typeof config.expo.version === 'string'
      ? config.expo.version
      : null;
  if (!version) throw new Error('app.json has no expo.version');
  return version;
}

function main(): void {
  const version = appVersion();
  for (const step of buildPlan(process.argv.slice(2), version)) {
    mkdirSync(dirname(step.output), { recursive: true });
    console.log(
      `\n▶ ${step.platform} ${version} (${step.profile}) → ${step.output}\n`,
    );
    const result = spawnSync('eas', step.args, { stdio: 'inherit' });
    if (result.status !== 0) {
      console.error(
        `✖ ${step.platform} build failed (exit ${result.status ?? 'signal'})`,
      );
      process.exit(result.status ?? 1);
    }
  }
}

if (process.argv[1]?.endsWith('build.ts')) main();
