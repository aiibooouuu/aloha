
/**
 * Aloha Backup Restore Coordinator
 *
 * Coordinates local restoration after the remote backup
 * has been authenticated, verified and decrypted.
 *
 * Local writes are rolled back if restoration fails.
 * Server authentication is deliberately a separate step.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { BackupPayload } from '@/types/backup';

import { prepareBackupRestore } from '@/services/backupRestoreService';

import {
  deriveBackupEncryptionKey,
  deriveBackupRecoverySigningKey,
} from '@/crypto/backupKeyDerivation';

import {
  getDeviceIdentityV3,
  restoreDeviceIdentityV3,
} from '@/crypto/deviceIdentityV3';

import {
  restoreDiaryEntries,
} from '@/storage/diary';

import {
  restoreDailyHistory,
  restoreBackupPreferences,
  STORAGE_KEYS,
  type StorageKey,
} from '@/storage/storage';

import {
  restoreFriends,
} from '@/storage/friends';

import {
  saveBackupEncryptionKey,
  getBackupEncryptionKey,
  removeBackupEncryptionKey,
  saveRecoverySigningPrivateKey,
  getRecoverySigningPrivateKey,
  removeRecoverySigningPrivateKey,
} from '@/storage/backupKeyStorage';

import {
  getX25519PrivateKey,
  saveX25519PrivateKey,
  removeX25519PrivateKey,
  getEd25519PrivateKey,
  saveEd25519PrivateKey,
  removeEd25519PrivateKey,
} from '@/storage/secureIdentity';

import { clearAuthSession } from '@/storage/session';
import { authenticateRestoredDevice } from '@/services/authService';
import { restoreUserProfile } from '@/storage/profile';
// --------------------------------------------------
// Types
// --------------------------------------------------

export type BackupRestoreResult = {
  status: 'restored';
  deviceId: string;
  authenticated: boolean;
  authenticationError?: string;
};

type StorageSnapshot = {
  asyncStorage: Record<string, string | null>;
  x25519PrivateKey: string | null;
  ed25519PrivateKey: string | null;
  backupEncryptionKey: string | null;
  recoverySigningPrivateKey: string | null;
};

// --------------------------------------------------
// Restore state
// --------------------------------------------------

let isRestoreInProgress = false;

// --------------------------------------------------
// Storage snapshot
// --------------------------------------------------

const RESTORE_STORAGE_KEYS = [
  STORAGE_KEYS.profile,
  '@aloha/diary-entries',
  STORAGE_KEYS.dailyHistory,
  STORAGE_KEYS.friends,
  STORAGE_KEYS.themeMode,
  STORAGE_KEYS.homeMode,
  STORAGE_KEYS.identityV3,
] as const;

async function createStorageSnapshot(): Promise<StorageSnapshot> {
  const entries = await Promise.all(
    RESTORE_STORAGE_KEYS.map(async (key) => [
      key,
      await AsyncStorage.getItem(key),
    ] as const),
  );

    const asyncStorage = Object.fromEntries(
    entries,
    ) as Record<string, string | null>;

  const [
    x25519PrivateKey,
    ed25519PrivateKey,
    backupEncryptionKey,
    recoverySigningPrivateKey,
  ] = await Promise.all([
    getX25519PrivateKey(),
    getEd25519PrivateKey(),
    getBackupEncryptionKey(),
    getRecoverySigningPrivateKey(),
  ]);

  return {
    asyncStorage,
    x25519PrivateKey,
    ed25519PrivateKey,
    backupEncryptionKey,
    recoverySigningPrivateKey,
  };
}

// --------------------------------------------------
// Rollback
// --------------------------------------------------

async function rollbackStorage(
  snapshot: StorageSnapshot,
): Promise<void> {
  const operations: Promise<unknown>[] = [];

  for (const key of RESTORE_STORAGE_KEYS) {
    const previousValue = snapshot.asyncStorage[key];

    operations.push(
      previousValue === null
        ? AsyncStorage.removeItem(key)
        : AsyncStorage.setItem(key, previousValue),
    );
  }

  operations.push(
    snapshot.x25519PrivateKey === null
      ? removeX25519PrivateKey()
      : saveX25519PrivateKey(snapshot.x25519PrivateKey),
  );

  operations.push(
    snapshot.ed25519PrivateKey === null
      ? removeEd25519PrivateKey()
      : saveEd25519PrivateKey(snapshot.ed25519PrivateKey),
  );

  operations.push(
    snapshot.backupEncryptionKey === null
      ? removeBackupEncryptionKey()
      : saveBackupEncryptionKey(snapshot.backupEncryptionKey),
  );

  operations.push(
    snapshot.recoverySigningPrivateKey === null
      ? removeRecoverySigningPrivateKey()
      : saveRecoverySigningPrivateKey(
          snapshot.recoverySigningPrivateKey,
        ),
  );

  const results = await Promise.allSettled(operations);

  if (results.some((result) => result.status === 'rejected')) {
    throw new Error(
      'Some previous local data could not be restored during rollback.',
    );
  }
}

// --------------------------------------------------
// Identity conflict check
// --------------------------------------------------

async function ensureIdentityCanBeRestored(
  payload: BackupPayload,
): Promise<void> {
  const existing = await getDeviceIdentityV3();

  if (!existing) {
    return;
  }

  const recovered = payload.identity;

  const sameIdentity =
    existing.deviceId === recovered.deviceId &&
    existing.x25519PublicKey.toLowerCase() ===
      recovered.x25519PublicKey.toLowerCase() &&
    existing.ed25519PublicKey.toLowerCase() ===
      recovered.ed25519PublicKey.toLowerCase();

  if (!sameIdentity) {
    throw new Error(
      'A different Aloha identity already exists on this device. ' +
      'It cannot be overwritten by backup recovery.',
    );
  }
}

// --------------------------------------------------
// Local restoration
// --------------------------------------------------

async function restoreLocalData(
  payload: BackupPayload,
  recoveryPhrase: string,
): Promise<void> {
  // 1. Restore the original cryptographic device identity first.
  await restoreDeviceIdentityV3(payload.identity);

  // 2. Restore the profile while preserving legacy Blobatar seeds.
  if (payload.profile === null) {
    await AsyncStorage.removeItem(STORAGE_KEYS.profile);
  } else {
    await restoreUserProfile({
      ...payload.profile,
      // Older backups don't contain a username.
      // Associate them with the identity being restored.
      username:
        payload.profile.username ?? payload.identity.deviceId,
    });
  }

  // 3. Restore private user data.
  await restoreDiaryEntries(payload.diaryEntries);

  await restoreDailyHistory(payload.dailyHistory);

  // 4. Restore friendship information.
  await restoreFriends(payload.friends);

  // 5. Restore application preferences.
  await restoreBackupPreferences(payload.preferences);

  // 6. Restore credentials derived from the recovery phrase.
  await saveBackupEncryptionKey(
    deriveBackupEncryptionKey(recoveryPhrase),
  );

  await saveRecoverySigningPrivateKey(
    deriveBackupRecoverySigningKey(recoveryPhrase).privateKey,
  );
}

// --------------------------------------------------
// Main coordinator
// --------------------------------------------------

/**
 * Restores a verified remote backup onto this device.
 *
 * Authentication is intentionally separate.
 */

export async function restoreBackup(
  recoveryPhrase: string,
): Promise<BackupRestoreResult> {
  if (isRestoreInProgress) {
    throw new Error('A backup restoration is already running.');
  }

  isRestoreInProgress = true;

  try {
    const normalizedPhrase = recoveryPhrase
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');

    let snapshot: StorageSnapshot | null = null;
    let restoredDeviceId = '';

    // Phase 1: Restore local data safely.
    try {
      // 1. Authenticate recovery and obtain verified payload.
      const payload = await prepareBackupRestore(normalizedPhrase);
      restoredDeviceId = payload.identity.deviceId;

      // 2. Refuse to overwrite another valid identity.
      await ensureIdentityCanBeRestored(payload);

      // 3. Snapshot existing local data and credentials.
      snapshot = await createStorageSnapshot();

      // 4. Restore local data and cryptographic credentials.
      await restoreLocalData(payload, normalizedPhrase);

      // 5. Remove the previous authentication session.
      await clearAuthSession();
    } catch (error) {
      if (snapshot) {
        try {
          await rollbackStorage(snapshot);
        } catch {
          throw new Error(
            'Backup restoration failed, and rollback was incomplete. ' +
            'Do not initialize a new identity on this device. ' +
            'Inspect local storage before continuing.',
          );
        }
      }

      throw error;
    }

    // Phase 2: Authenticate the restored identity.
    try {
      await authenticateRestoredDevice();

      return {
        status: 'restored',
        deviceId: restoredDeviceId,
        authenticated: true,
      };
    } catch (error) {
      // Local recovery succeeded. Do not roll it back because
      // the server may simply be temporarily unavailable.
      return {
        status: 'restored',
        deviceId: restoredDeviceId,
        authenticated: false,
        authenticationError:
          error instanceof Error
            ? error.message
            : 'Authentication is pending. Please try again.',
      };
    }
  } finally {
    // Always release the restore lock, including on failure.
    isRestoreInProgress = false;
  }
}

