import type { ExpoConfig } from 'expo/config';
import appConfig from '../../../app.config';

type EntitlementsMod = (config: object) => Promise<{ modResults: Record<string, unknown> }>;
type ConfigWithMods = ExpoConfig & { mods?: { ios?: { entitlements?: EntitlementsMod } } };

const BASE: ExpoConfig = {
  name: 'mobile',
  slug: 'mobile',
  ios: { bundleIdentifier: 'com.studafly.mobile', usesAppleSignIn: true },
  plugins: ['expo-secure-store', 'expo-notifications'],
};

function build(freeSigning: string | undefined): ExpoConfig {
  const original = process.env.EXPO_PUBLIC_IOS_FREE_SIGNING;
  try {
    if (freeSigning === undefined) delete process.env.EXPO_PUBLIC_IOS_FREE_SIGNING;
    else process.env.EXPO_PUBLIC_IOS_FREE_SIGNING = freeSigning;
    return appConfig({ config: BASE, projectRoot: '.', staticConfigPath: null, packageJsonPath: null });
  } finally {
    if (original === undefined) delete process.env.EXPO_PUBLIC_IOS_FREE_SIGNING;
    else process.env.EXPO_PUBLIC_IOS_FREE_SIGNING = original;
  }
}

async function entitlementsAfter(config: ExpoConfig): Promise<Record<string, unknown>> {
  const mod = (config as ConfigWithMods).mods?.ios?.entitlements;
  const modResults = { 'aps-environment': 'development', 'com.apple.developer.applesignin': ['Default'], other: true };
  if (!mod) return modResults;
  const result = await mod({
    ...config,
    modResults,
    modRequest: { nextMod: async (cfg: object) => cfg, platform: 'ios', modName: 'entitlements', projectRoot: '.' },
  });
  return result.modResults;
}

describe('app config, iOS signing', () => {
  it('keeps Sign in with Apple and push by default', async () => {
    const config = build(undefined);

    expect(config.plugins).toContain('expo-notifications');
    expect(await entitlementsAfter(config)).toEqual({
      'aps-environment': 'development',
      'com.apple.developer.applesignin': ['Default'],
      other: true,
    });
  });

  it('removes the entitlements a free Apple account cannot sign', async () => {
    const config = build('true');

    expect(config.ios?.bundleIdentifier).toBe('com.studafly.mobile');
    expect(await entitlementsAfter(config)).toEqual({ other: true });
  });
});
