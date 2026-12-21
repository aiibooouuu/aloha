
/**
 * Aloha Backup Restore Service
 *
 * Handles new-device backup recovery.
 *
 * Flow:
 * 1. Validate recovery phrase.
 * 2. Derive encryption and recovery signing keys.
 * 3. Authenticate using a recovery challenge.
 * 4. Retrieve the encrypted backup using a restricted token.
 * 5. Verify the original device's backup signature.
 * 6. Decrypt and validate the backup.
 *
 * This service does not modify local storage.
 */

import { NETWORK_CONFIG } from '@/constants/network';

import {
  deriveBackupEncryptionKey,
  deriveBackupRecoverySigningKey,
  validateBackupRecoveryPhrase,
} from '@/crypto/backupKeyDerivation';

import {
  decryptBackup,
} from '@/crypto/backupCrypto';

import {
  signAuthChallengeWithPrivateKey,
  verifyIdentitySignature,
} from '@/crypto/identitySigning';

import {
  createBackupSignaturePayload,
} from '@/crypto/backupManager';

import {
  validateBackupPayload,
} from '@/storage/backupValidation';

import type { BackupPayload } from '@/types/backup';

// --------------------------------------------------
// API response types
// --------------------------------------------------

type RecoveryChallengeResponse = {
  deviceId: string;
  challenge: string;
  expiresAt: string;
};

type RecoveryVerificationResponse = {
  status: 'recovery_authenticated';
  deviceId: string;
  recoveryToken: string;
  expiresAt: string;
};

type RecoveryBackupResponse = {
  backup: {
    version: number;
    ciphertext: string;
    nonce: string;
    signature: string;
    updated_at: string;
  };
  identity: {
    deviceId: string;
    ed25519PublicKey: string;
  };
};

// --------------------------------------------------
// API helper
// --------------------------------------------------

async function recoveryRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(
      `${NETWORK_CONFIG.apiUrl}${path}`,
      {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token
            ? { Authorization: `Bearer ${token}` }
            : {}),
          ...options.headers,
        },
      },
    );
} catch (error) {
  const details =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : String(error);

  console.error('[Aloha Recovery] Network request failed', {
    url: `${NETWORK_CONFIG.apiUrl}${path}`,
    method: options.method ?? 'GET',
    error: details,
  });

  throw new Error(
    `Could not connect to the Aloha server: ${details}`,
  );
}

  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      result &&
      typeof result === 'object' &&
      'error' in result &&
      typeof result.error === 'string'
        ? result.error
        : 'Recovery request failed.';

    throw new Error(message);
  }

  return result as T;
}

// --------------------------------------------------
// Recovery challenge
// --------------------------------------------------

async function requestRecoveryChallenge(
  recoveryPublicKey: string,
): Promise<RecoveryChallengeResponse> {
  const result =
    await recoveryRequest<RecoveryChallengeResponse>(
      '/recovery/challenge',
      {
        method: 'POST',
        body: JSON.stringify({ recoveryPublicKey }),
      },
    );

  if (
    typeof result.deviceId !== 'string' ||
    !/^aloha_[0-9a-f]{32}$/i.test(result.deviceId) ||
    typeof result.challenge !== 'string' ||
    !/^[0-9a-f]{64}$/i.test(result.challenge) ||
    typeof result.expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(result.expiresAt)) ||
    Date.parse(result.expiresAt) <= Date.now()
  ) {
    throw new Error(
      'The server returned an invalid recovery challenge.',
    );
  }

  return result;
}

// --------------------------------------------------
// Recovery verification
// --------------------------------------------------

async function verifyRecoveryChallenge(
  deviceId: string,
  challenge: string,
  signature: string,
): Promise<RecoveryVerificationResponse> {
  const result =
    await recoveryRequest<RecoveryVerificationResponse>(
      '/recovery/verify',
      {
        method: 'POST',
        body: JSON.stringify({
          deviceId,
          challenge,
          signature,
        }),
      },
    );

  if (
    result.status !== 'recovery_authenticated' ||
    result.deviceId !== deviceId ||
    typeof result.recoveryToken !== 'string' ||
    result.recoveryToken.length !== 43 ||
    !Number.isFinite(Date.parse(result.expiresAt)) ||
    Date.parse(result.expiresAt) <= Date.now()
  ) {
    throw new Error(
      'The server returned an invalid recovery session.',
    );
  }

  return result;
}

// --------------------------------------------------
// Retrieve encrypted backup
// --------------------------------------------------

async function retrieveRecoveryBackup(
  recoveryToken: string,
): Promise<RecoveryBackupResponse> {
  const result =
    await recoveryRequest<RecoveryBackupResponse>(
      '/recovery/backup',
      {
        method: 'GET',
      },
      recoveryToken,
    );

  if (
    !result.backup ||
    !result.identity ||
    typeof result.identity.deviceId !== 'string' ||
    !/^[0-9a-f]{64}$/i.test(
      result.identity.ed25519PublicKey,
    ) ||
    !Number.isSafeInteger(result.backup.version) ||
    result.backup.version < 1 ||
    typeof result.backup.ciphertext !== 'string' ||
    !/^(?:[0-9a-f]{2})+$/i.test(result.backup.ciphertext) ||
    typeof result.backup.nonce !== 'string' ||
    !/^[0-9a-f]{48}$/i.test(result.backup.nonce) ||
    typeof result.backup.signature !== 'string' ||
    !/^[0-9a-f]{128}$/i.test(result.backup.signature)
  ) {
    throw new Error(
      'The server returned an invalid backup package.',
    );
  }

  return result;
}

// --------------------------------------------------
// Main restore preparation
// --------------------------------------------------

/**
 * Authenticates using the recovery phrase and prepares
 * a validated backup payload.
 *
 * This function does not modify local storage.
 */
export async function prepareBackupRestore(
  recoveryPhrase: string,
): Promise<BackupPayload> {
  // 1. Normalize and validate the recovery phrase.
  const normalizedPhrase = recoveryPhrase
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

  if (!validateBackupRecoveryPhrase(normalizedPhrase)) {
    throw new Error('Invalid recovery phrase.');
  }

  // 2. Derive independent encryption and signing keys.
  const encryptionKey =
    deriveBackupEncryptionKey(normalizedPhrase);

  const recoverySigningKeys =
    deriveBackupRecoverySigningKey(normalizedPhrase);

  // 3. Request a recovery challenge.
    const challengeResponse =
    await requestRecoveryChallenge(
        recoverySigningKeys.publicKey,
    );

  const deviceId = challengeResponse.deviceId;

  // 4. Sign the raw challenge using the recovery private key.
  const recoverySignature =
    signAuthChallengeWithPrivateKey(
      challengeResponse.challenge,
      recoverySigningKeys.privateKey,
    );

  // 5. Exchange the signature for a restricted recovery token.
  const recoverySession =
    await verifyRecoveryChallenge(
      deviceId,
      challengeResponse.challenge,
      recoverySignature,
    );

  // 6. Retrieve the encrypted backup.
  const recovered = await retrieveRecoveryBackup(
    recoverySession.recoveryToken,
  );

  // 7. Confirm the backup belongs to the recovered identity.
  if (recovered.identity.deviceId !== deviceId) {
    throw new Error(
      'The recovered backup belongs to a different device identity.',
    );
  }

  // 8. Reconstruct the exact signature payload.
  const signaturePayload = createBackupSignaturePayload(
    deviceId,
    recovered.backup.version,
    recovered.backup.nonce,
    recovered.backup.ciphertext,
  );

  // 9. Verify using the original device's trusted public key.
  const signatureIsValid = verifyIdentitySignature(
    signaturePayload,
    recovered.backup.signature,
    recovered.identity.ed25519PublicKey,
  );

  if (!signatureIsValid) {
    throw new Error(
      'Backup signature verification failed. The backup cannot be trusted.',
    );
  }

  // 10. Decrypt the backup.
  let plaintext: string;

  try {
    plaintext = decryptBackup(
      recovered.backup.ciphertext,
      recovered.backup.nonce,
      encryptionKey,
    );
  } catch {
    throw new Error(
      'Could not decrypt the backup. Check your recovery phrase.',
    );
  }

  // 11. Parse the decrypted payload.
  let parsed: unknown;

  try {
    parsed = JSON.parse(plaintext);
  } catch {
    throw new Error(
      'The decrypted backup has an invalid format.',
    );
  }

  // 12. Validate the backup structure.
  if (!validateBackupPayload(parsed)) {
    throw new Error(
      'The backup data failed validation.',
    );
  }

  const payload = parsed as BackupPayload;

  // 13. Confirm the identity matches the trusted server identity.
  if (
    payload.identity.deviceId !== deviceId ||
    payload.identity.ed25519PublicKey.toLowerCase() !==
      recovered.identity.ed25519PublicKey.toLowerCase()
  ) {
    throw new Error(
      'The backup identity does not match the server identity.',
    );
  }

  return payload;
}
