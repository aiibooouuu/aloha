
import {
  verify as verifySignature,
  createPublicKey,
} from 'node:crypto';

import { sql } from '../database/client.js';
import { getIdentity } from '../auth/identity.js';

export type BackupUpload = {
  version: number;
  ciphertext: string;
  nonce: string;
  signature: string;
};

export type StoredBackup = {
  version: number;
  ciphertext: string;
  nonce: string;
  signature: string;
  updated_at: Date;
};

const MAX_CIPHERTEXT_LENGTH = 20 * 1024 * 1024;

const isValidHex = (
  value: string,
  expectedLength?: number,
): boolean => {
  if (typeof value !== 'string' || !/^[0-9a-f]+$/i.test(value)) {
    return false;
  }

  if (expectedLength !== undefined) {
    return value.length === expectedLength;
  }

  return value.length % 2 === 0;
};

// Convert a raw Ed25519 public key into Node.js format.
const createEd25519PublicKey = (publicKeyHex: string) => {
  const prefix = Buffer.from('302a300506032b6570032100', 'hex');
  const key = Buffer.from(publicKeyHex, 'hex');

  return createPublicKey({
    key: Buffer.concat([prefix, key]),
    format: 'der',
    type: 'spki',
  });
};

// Must match the client's createBackupSignaturePayload().
const createSignaturePayload = (
  userId: string,
  version: number,
  nonce: string,
  ciphertext: string,
): string => {
  return JSON.stringify({
    version,
    userId,
    nonce,
    ciphertext,
  });
};

// Validate the encrypted backup package.
const validateBackupUpload = (backup: BackupUpload): boolean => {
  if (
    !Number.isSafeInteger(backup.version) ||
    backup.version < 1
  ) {
    return false;
  }

  if (
    !isValidHex(backup.nonce, 48) ||
    !isValidHex(backup.signature, 128) ||
    !isValidHex(backup.ciphertext)
  ) {
    return false;
  }

  if (
    backup.ciphertext.length <= 32 ||
    backup.ciphertext.length > MAX_CIPHERTEXT_LENGTH
  ) {
    return false;
  }

  return true;
};

// Verify the backup using the registered device identity.
const verifyBackupSignature = (
  userId: string,
  backup: BackupUpload,
  publicKeyHex: string,
): boolean => {
  try {
    const payload = createSignaturePayload(
      userId,
      backup.version,
      backup.nonce,
      backup.ciphertext,
    );

    const publicKey = createEd25519PublicKey(publicKeyHex);

    return verifySignature(
      null,
      Buffer.from(payload, 'utf8'),
      publicKey,
      Buffer.from(backup.signature, 'hex'),
    );
  } catch {
    return false;
  }
};

/**
 * Save an encrypted backup.
 *
 * First upload must have version 1.
 * Every subsequent upload must increment the version by exactly 1.
 */
export const saveBackup = async (
  userId: string,
  backup: BackupUpload,
): Promise<number> => {
  if (!validateBackupUpload(backup)) {
    throw new Error('Invalid backup data');
  }

  // Always obtain the public key from the registered identity.
  const identity = await getIdentity(userId);

  if (!identity) {
    throw new Error('Registered identity not found');
  }

  const isValidSignature = verifyBackupSignature(
    userId,
    backup,
    identity.ed25519_public_key,
  );

  if (!isValidSignature) {
    throw new Error('Invalid backup signature');
  }

  // Insert version 1, or update only if the supplied version
  // is exactly one greater than the currently stored version.

const result = await sql`
  INSERT INTO backups (
    user_id,
    ciphertext,
    nonce,
    signature,
    version,
    updated_at
  )
  SELECT
    ${userId},
    ${backup.ciphertext},
    ${backup.nonce},
    ${backup.signature},
    ${backup.version},
    NOW()
  WHERE ${backup.version} = 1
     OR EXISTS (
       SELECT 1
       FROM backups
       WHERE user_id = ${userId}
     )

  ON CONFLICT (user_id)
  DO UPDATE SET
    ciphertext = EXCLUDED.ciphertext,
    nonce = EXCLUDED.nonce,
    signature = EXCLUDED.signature,
    version = EXCLUDED.version,
    updated_at = NOW()
  WHERE backups.version = EXCLUDED.version - 1

  RETURNING version
`;


  if (result.length === 0) {
    throw new Error('Backup version conflict');
  }

  return Number(result[0].version);
};

/**
 * Retrieve the current user's encrypted backup.
 */

export const getBackup = async (
  userId: string,
): Promise<StoredBackup | null> => {
  const result = await sql`
    SELECT
      version,
      ciphertext,
      nonce,
      signature,
      updated_at
    FROM backups
    WHERE user_id = ${userId}
    LIMIT 1
  `;

  if (result.length === 0) {
    return null;
  }

  const backup = result[0];

  return {
    version: Number(backup.version),
    ciphertext: String(backup.ciphertext),
    nonce: String(backup.nonce),
    signature: String(backup.signature),
    updated_at: backup.updated_at as Date,
  };
};

