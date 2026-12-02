
/**
 * Aloha Session Storage
 *
 * Stores the authenticated server session separately
 * from the device's cryptographic identity.
 *
 * Native: Expo SecureStore.
 * Web: AsyncStorage development fallback.
 */

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';


const SESSION_STORAGE_KEY = 'aloha.auth.session.v1';

export type AuthSession = {
  deviceId: string;
  token: string;
  expiresAt: string;
};

function isValidSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const session = value as Partial<AuthSession>;

  return (
    typeof session.deviceId === 'string' &&
    /^aloha_[0-9a-f]{32}$/i.test(session.deviceId) &&
    typeof session.token === 'string' &&
    session.token.length > 0 &&
    typeof session.expiresAt === 'string' &&
    !Number.isNaN(Date.parse(session.expiresAt))
  );
}

async function readStoredSession(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(SESSION_STORAGE_KEY);
  }

  return SecureStore.getItemAsync(SESSION_STORAGE_KEY);
}

async function writeStoredSession(value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(SESSION_STORAGE_KEY, value);
    return;
  }

  await SecureStore.setItemAsync(SESSION_STORAGE_KEY, value);
}

export async function saveAuthSession(
  session: AuthSession,
): Promise<void> {
  if (!isValidSession(session)) {
    throw new Error('Invalid authentication session.');
  }

  if (Date.parse(session.expiresAt) <= Date.now()) {
    throw new Error('Cannot save an expired authentication session.');
  }

  await writeStoredSession(JSON.stringify(session));
}

export async function getAuthSession(): Promise<AuthSession | null> {
  const stored = await readStoredSession();

  if (!stored) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(stored);

    if (!isValidSession(parsed)) {
      await clearAuthSession();
      return null;
    }

    if (Date.parse(parsed.expiresAt) <= Date.now()) {
      await clearAuthSession();
      return null;
    }

    return parsed;
  } catch {
    await clearAuthSession();
    return null;
  }
}

export async function clearAuthSession(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }

  await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
}

export async function hasValidAuthSession(): Promise<boolean> {
  return (await getAuthSession()) !== null;
}
