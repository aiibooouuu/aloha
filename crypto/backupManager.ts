
/**
 * Aloha Backup Manager
 *
 * Creates encrypted and signed backup packages.
 *
 * The recovery phrase is never required during routine backups.
 * The derived encryption key is retrieved from secure storage.
 */

import { encryptBackup } from '@/crypto/backupCrypto';
import { signIdentityPayload } from '@/crypto/identitySigning';
import { createValidatedBackupPayload } from '@/storage/createBackup';
import { getBackupEncryptionKey } from '@/storage/backupKeyStorage';

export type BackupUpload = {
  version: number;
  ciphertext: string;
  nonce: string;
  signature: string;
};

const MAX_BACKUP_SIZE = 10 * 1024 * 1024;

/**
 * Creates the exact string that the server verifies.
 */
export function createBackupSignaturePayload(
  userId: string,
  version: number,
  nonce: string,
  ciphertext: string,
): string {
  return JSON.stringify({
    version,
    userId,
    nonce,
    ciphertext,
  });
}

/**
 * Creates an encrypted and signed backup ready for upload.
 *
 * The encryption key is retrieved from secure storage.
 */
export async function createBackupUpload(
  userId: string,
  version: number,
): Promise<BackupUpload> {
  if (!userId || typeof userId !== 'string') {
    throw new Error('A valid user ID is required.');
  }

  if (!Number.isSafeInteger(version) || version < 1) {
    throw new Error('Backup version must be a positive integer.');
  }

  // 1. Retrieve the locally stored encryption key.
  const encryptionKey = await getBackupEncryptionKey();

  if (!encryptionKey) {
    throw new Error(
      'Backup encryption is not configured. Complete backup setup first.',
    );
  }

  // 2. Collect and validate backup data.
  const payload = await createValidatedBackupPayload();

  if (payload.identity.deviceId !== userId) {
    throw new Error(
      'Backup identity does not match the authenticated user.',
    );
  }

  // 3. Serialize the backup.
  const plaintext = JSON.stringify(payload);

  const plaintextSize = new TextEncoder().encode(plaintext).length;

  if (plaintextSize > MAX_BACKUP_SIZE) {
    throw new Error(
      'Backup exceeds the maximum allowed size of 10 MB.',
    );
  }

  // 4. Encrypt the backup.
  const encrypted = encryptBackup(plaintext, encryptionKey);

  // 5. Create the canonical signature payload.
  const signaturePayload = createBackupSignaturePayload(
    userId,
    version,
    encrypted.nonce,
    encrypted.ciphertext,
  );

  // 6. Sign using the registered device identity.
  const signature = await signIdentityPayload(signaturePayload);

  // 7. Return the encrypted package.
  return {
    version,
    ciphertext: encrypted.ciphertext,
    nonce: encrypted.nonce,
    signature,
  };
}
