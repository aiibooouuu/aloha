
/**
 * Aloha Backup Key Storage
 *
 * Stores the keys derived from the recovery phrase.
 *
 * Native: Expo SecureStore.
 * Web: AsyncStorage development fallback.
 *
 * The recovery phrase itself is never stored.
 */

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKUP_KEY_STORAGE = 'aloha.backup.encryption-key.v1';
const RECOVERY_PRIVATE_KEY_STORAGE =
  'aloha.backup.recovery-signing-private-key.v1';

function isValidKey(key: string): boolean {
  return /^[0-9a-f]{64}$/i.test(key);
}

// Backup encryption key

export async function saveBackupEncryptionKey(
  key: string,
): Promise<void> {
  if (!isValidKey(key)) {
    throw new Error('Invalid backup encryption key.');
  }

  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(BACKUP_KEY_STORAGE, key);
    return;
  }

  await SecureStore.setItemAsync(BACKUP_KEY_STORAGE, key);
}

export async function getBackupEncryptionKey(): Promise<
  string | null
> {
  let key: string | null;

  if (Platform.OS === 'web') {
    key = await AsyncStorage.getItem(BACKUP_KEY_STORAGE);
  } else {
    key = await SecureStore.getItemAsync(BACKUP_KEY_STORAGE);
  }

  if (!key) {
    return null;
  }

  if (!isValidKey(key)) {
    await removeBackupEncryptionKey();
    return null;
  }

  return key;
}

export async function removeBackupEncryptionKey(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(BACKUP_KEY_STORAGE);
    return;
  }

  await SecureStore.deleteItemAsync(BACKUP_KEY_STORAGE);
}

export async function hasBackupEncryptionKey(): Promise<boolean> {
  return (await getBackupEncryptionKey()) !== null;
}

// Recovery signing private key

export async function saveRecoverySigningPrivateKey(
  key: string,
): Promise<void> {
  if (!isValidKey(key)) {
    throw new Error('Invalid recovery signing private key.');
  }

  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(RECOVERY_PRIVATE_KEY_STORAGE, key);
    return;
  }

  await SecureStore.setItemAsync(RECOVERY_PRIVATE_KEY_STORAGE, key);
}

export async function getRecoverySigningPrivateKey(): Promise<
  string | null
> {
  let key: string | null;

  if (Platform.OS === 'web') {
    key = await AsyncStorage.getItem(RECOVERY_PRIVATE_KEY_STORAGE);
  } else {
    key = await SecureStore.getItemAsync(
      RECOVERY_PRIVATE_KEY_STORAGE,
    );
  }

  if (!key) {
    return null;
  }

  if (!isValidKey(key)) {
    await removeRecoverySigningPrivateKey();
    return null;
  }

  return key;
}

export async function removeRecoverySigningPrivateKey(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(RECOVERY_PRIVATE_KEY_STORAGE);
    return;
  }

  await SecureStore.deleteItemAsync(RECOVERY_PRIVATE_KEY_STORAGE);
}

export async function hasRecoverySigningPrivateKey(): Promise<boolean> {
  return (await getRecoverySigningPrivateKey()) !== null;
}
