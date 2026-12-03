import { Dimensions, PixelRatio, Platform } from 'react-native';
import Constants from 'expo-constants';
import { requireOptionalNativeModule } from 'expo';
import * as Updates from 'expo-updates';
import type { BuildInfoInput } from '@/lib/buildInfoSections';

interface Account {
  userId: string | null;
  email: string | null;
}

function textField(source: unknown, key: string): string | null {
  if (typeof source !== 'object' || source === null) return null;
  const value: unknown = Reflect.get(source, key);
  return typeof value === 'string' || typeof value === 'number' ? String(value) : null;
}

function platformField(key: string): string | null {
  return textField(Platform.constants, key);
}

function updateMessage(): string | null {
  const metadata: unknown = Reflect.get(Updates.manifest, 'metadata');
  return textField(metadata, 'message') ?? textField(metadata, 'updateGroup');
}

function screenLabel(): string {
  const window = Dimensions.get('window');
  const screen = Dimensions.get('screen');
  const scale = PixelRatio.get();
  return `${Math.round(screen.width)}x${Math.round(screen.height)} (janela ${Math.round(window.width)}x${Math.round(window.height)}) @${scale}x`;
}

function intlOptions(): Intl.ResolvedDateTimeFormatOptions | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions();
  } catch {
    return null;
  }
}

function nativeBuild(): string | null {
  const fromApplication = textField(requireOptionalNativeModule('ExpoApplication'), 'nativeBuildVersion');
  if (fromApplication) return fromApplication;
  if (Platform.OS === 'ios') return textField(Constants.platform?.ios, 'buildNumber');
  if (Platform.OS === 'android') return textField(Constants.platform?.android, 'versionCode');
  return null;
}

function bundleId(): string | null {
  const config = Constants.expoConfig;
  if (Platform.OS === 'ios') return config?.ios?.bundleIdentifier ?? null;
  if (Platform.OS === 'android') return config?.android?.package ?? null;
  return null;
}

function osVersion(): string {
  if (Platform.OS !== 'android') return String(Platform.Version);
  return `${platformField('Release') ?? '—'} (API ${String(Platform.Version)})`;
}

function deviceModel(): string | null {
  if (Platform.OS === 'android') return platformField('Model');
  return textField(Constants.platform?.ios, 'platform');
}

export function collectBuildInfo(account: Account): BuildInfoInput {
  const intl = intlOptions();
  return {
    appName: Constants.expoConfig?.name ?? null,
    appVersion: Constants.expoConfig?.version ?? null,
    buildNumber: nativeBuild(),
    bundleId: bundleId(),
    sessionId: Constants.sessionId,
    executionEnvironment: Constants.executionEnvironment,
    runtimeVersion: Updates.runtimeVersion,
    channel: Updates.channel,
    updatesEnabled: Updates.isEnabled,
    isEmbeddedLaunch: Updates.isEmbeddedLaunch,
    isEmergencyLaunch: Updates.isEmergencyLaunch,
    emergencyLaunchReason: Updates.emergencyLaunchReason,
    updateId: Updates.updateId,
    updateCreatedAt: Updates.createdAt,
    launchDurationMs: Updates.launchDuration,
    updateMessage: updateMessage(),
    checkAutomatically: Updates.checkAutomatically,
    os: Platform.OS,
    osVersion: osVersion(),
    deviceModel: deviceModel(),
    deviceBrand: Platform.OS === 'android' ? platformField('Brand') : 'Apple',
    screen: screenLabel(),
    locale: intl?.locale ?? null,
    timeZone: intl?.timeZone ?? null,
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? null,
    isHermes: Reflect.has(globalThis, 'HermesInternal'),
    isDev: __DEV__,
    userId: account.userId,
    email: account.email,
  };
}
