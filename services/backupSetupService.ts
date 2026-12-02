
/**
 * Aloha Backup Setup Service
 *
 * Generates and validates the recovery phrase locally.
 * Derives separate encryption and recovery signing keys.
 * Stores both private keys locally.
 * Registers only the recovery public key with the backend.
 *
 * Setup is retry-safe:
 * - Missing local keys are saved.
 * - Existing keys must match the supplied recovery phrase.
 * - Existing keys are never silently replaced.
 */

import {
  generateBackupRecoveryPhrase,
  validateBackupRecoveryPhrase,
  deriveBackupEncryptionKey,
  deriveBackupRecoverySigningKey,
} from '@/crypto/backupKeyDerivation';

import {
  saveBackupEncryptionKey,
  getBackupEncryptionKey,
  saveRecoverySigningPrivateKey,
  getRecoverySigningPrivateKey,
} from '@/storage/backupKeyStorage';

import {
  authenticateDevice,
  getCurrentSession,
} from '@/services/authService';
import { NETWORK_CONFIG } from '@/constants/network';

/**
 * Generates a new 12-word recovery phrase.
 * Display it to the user and ask them to confirm it.
 */
export function generateRecoveryPhrase(): string {
  return generateBackupRecoveryPhrase();
}

/**
 * Registers the recovery public key with the backend.
 *
 * The private key and recovery phrase never leave the device.
 */
async function registerRecoveryPublicKey(
  publicKey: string,
  token: string,
): Promise<void> {
  const response = await fetch(
    `${NETWORK_CONFIG.apiUrl}/recovery/key`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        recoveryPublicKey: publicKey,
      }),
    },
  );

  if (!response.ok) {
    const result = await response.json().catch(() => null);

    throw new Error(
      result?.error ??
        `Recovery key registration failed (${response.status}).`,
    );
  }
}

/**
 * Validates the confirmed phrase, derives both keys,
 * stores any missing keys, and registers the public key.
 *
 * Safe to retry if a previous attempt failed partway through.
 */
export async function completeBackupSetup(
  recoveryPhrase: string,
): Promise<void> {
  const normalizedPhrase = recoveryPhrase
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

  if (!validateBackupRecoveryPhrase(normalizedPhrase)) {
    throw new Error('Invalid recovery phrase.');
  }

  let session = await getCurrentSession();

  if (!session) {
    session = await authenticateDevice();
  }

  const encryptionKey =
    deriveBackupEncryptionKey(normalizedPhrase);

  const signingKeys =
    deriveBackupRecoverySigningKey(normalizedPhrase);

  // Read any keys already stored on this device.
  const [
    existingEncryptionKey,
    existingSigningPrivateKey,
  ] = await Promise.all([
    getBackupEncryptionKey(),
    getRecoverySigningPrivateKey(),
  ]);

  // Never overwrite a key that belongs to a different phrase.
  if (
    existingEncryptionKey &&
    existingEncryptionKey !== encryptionKey
  ) {
    throw new Error(
      'The recovery phrase does not match the existing backup encryption key. Existing keys were not changed.',
    );
  }

  if (
    existingSigningPrivateKey &&
    existingSigningPrivateKey !== signingKeys.privateKey
  ) {
    throw new Error(
      'The recovery phrase does not match the existing recovery signing key. Existing keys were not changed.',
    );
  }

  // Save missing keys. This also allows retry after a partial save.
  if (!existingEncryptionKey) {
    await saveBackupEncryptionKey(encryptionKey);
  }

  if (!existingSigningPrivateKey) {
    await saveRecoverySigningPrivateKey(signingKeys.privateKey);
  }

  // Registering the same public key again is supported by the backend.
  // If this request fails, the user can safely retry setup.
  await registerRecoveryPublicKey(
    signingKeys.publicKey,
    session.token,
  );
}
