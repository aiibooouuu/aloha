
/**
 * Aloha Backup Sync Service
 *
 * Coordinates local backup creation and remote synchronization.
 *
 * Encryption and signing: backupManager.ts
 * HTTP communication: backupApi.ts
 * Authentication: authService.ts
 */

import {
  authenticateDevice,
  getCurrentSession,
} from '@/services/authService';

import {
  uploadBackup,
  getRemoteBackup,
} from '@/services/backupApi';

import { createBackupUpload } from '@/crypto/backupManager';

export type BackupSyncResult = {
  status: 'success';
  version: number;
};

export async function syncBackup(): Promise<BackupSyncResult> {
  // 1. Ensure that the device has a valid server session.
  let session = await getCurrentSession();

  if (!session) {
    session = await authenticateDevice();
  }

  // 2. Retrieve the latest remote backup.
  const remoteBackup = await getRemoteBackup();

  // 3. Calculate the next sequential version.
  const nextVersion = remoteBackup
    ? remoteBackup.version + 1
    : 1;

  // 4. Create the encrypted and signed backup.
  const backup = await createBackupUpload(
    session.deviceId,
    nextVersion,
  );

  // 5. Upload the backup.
  const savedVersion = await uploadBackup(backup);

  if (savedVersion !== nextVersion) {
    throw new Error('Backup version confirmation failed.');
  }

  return {
    status: 'success',
    version: savedVersion,
  };
}
 