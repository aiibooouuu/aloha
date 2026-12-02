
/**
 * Aloha Secure Identity Storage
 *
 * Stores device identity private keys.
 *
 * Native:
 *   Uses Expo SecureStore.
 *
 * Web:
 *   Uses AsyncStorage as a development compatibility fallback.
 *
 * The web fallback is not equivalent to native secure storage.
 */

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SECURE_IDENTITY_KEYS = {
  legacy: 'aloha.identity.private-key',
  x25519: 'aloha.identity.x25519-private-key',
  ed25519: 'aloha.identity.ed25519-private-key',
} as const;

type IdentityKeyType = keyof typeof SECURE_IDENTITY_KEYS;

async function saveKey(
  type: IdentityKeyType,
  privateKey: string,
): Promise<void> {
  const storageKey = SECURE_IDENTITY_KEYS[type];

  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(storageKey, privateKey);
    return;
  }

  await SecureStore.setItemAsync(storageKey, privateKey);
}

async function getKey(
  type: IdentityKeyType,
): Promise<string | null> {
  const storageKey = SECURE_IDENTITY_KEYS[type];

  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(storageKey);
  }

  return SecureStore.getItemAsync(storageKey);
}

async function removeKey(
  type: IdentityKeyType,
): Promise<void> {
  const storageKey = SECURE_IDENTITY_KEYS[type];

  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(storageKey);
    return;
  }

  await SecureStore.deleteItemAsync(storageKey);
}

// Legacy secp256k1 identity key.
// Keep these functions for existing callers.

export async function savePrivateIdentityKey(
  privateKey: string,
): Promise<void> {
  await saveKey('legacy', privateKey);
}

export async function getPrivateIdentityKey(): Promise<string | null> {
  return getKey('legacy');
}

export async function hasPrivateIdentityKey(): Promise<boolean> {
  return (await getPrivateIdentityKey()) !== null;
}

export async function removePrivateIdentityKey(): Promise<void> {
  await removeKey('legacy');
}

// V3 X25519 key agreement private key.

export async function saveX25519PrivateKey(
  privateKey: string,
): Promise<void> {
  await saveKey('x25519', privateKey);
}

export async function getX25519PrivateKey(): Promise<string | null> {
  return getKey('x25519');
}

export async function removeX25519PrivateKey(): Promise<void> {
  await removeKey('x25519');
}

// V3 Ed25519 signing private key.

export async function saveEd25519PrivateKey(
  privateKey: string,
): Promise<void> {
  await saveKey('ed25519', privateKey);
}

export async function getEd25519PrivateKey(): Promise<string | null> {
  return getKey('ed25519');
}

export async function removeEd25519PrivateKey(): Promise<void> {
  await removeKey('ed25519');
}
