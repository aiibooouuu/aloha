
import { sql } from '../database/client.js';

const isValidRecoveryPublicKey = (key: string): boolean => {
  return /^[0-9a-fA-F]{64}$/.test(key);
};

export type RecoveryKeyResult = {
  status: 'registered';
};

export const registerRecoveryPublicKey = async (
  userId: string,
  publicKey: string
): Promise<RecoveryKeyResult> => {
  if (!isValidRecoveryPublicKey(publicKey)) {
    throw new Error('Invalid recovery public key');
  }

  const normalizedKey = publicKey.toLowerCase();

  // First attempt: register the key if none exists.
  const result = await sql`
    UPDATE users
    SET recovery_ed25519_public_key = ${normalizedKey}
    WHERE id = ${userId}
    AND recovery_ed25519_public_key IS NULL
    RETURNING id
  `;

  if (result.length > 0) {
    return { status: 'registered' };
  }

  // Allow an identical retry, but never replace an existing key.
  const identity = await sql`
    SELECT recovery_ed25519_public_key
    FROM users
    WHERE id = ${userId}
    LIMIT 1
  `;

  if (identity.length === 0) {
    throw new Error('Device identity not found');
  }

  const existingKey =
    identity[0].recovery_ed25519_public_key;

  if (existingKey === normalizedKey) {
    return { status: 'registered' };
  }

  throw new Error('Recovery key is already registered');
};

export const getRecoveryPublicKey = async (
  userId: string
): Promise<string | null> => {
  const result = await sql`
    SELECT recovery_ed25519_public_key
    FROM users
    WHERE id = ${userId}
    LIMIT 1
  `;

  if (result.length === 0) {
    return null;
  }

  return result[0].recovery_ed25519_public_key ?? null;
};

/**
 * Finds the original device identity using its recovery public key.
 *
 * The recovery public key has a unique database index.
 */
export const findDeviceIdByRecoveryPublicKey = async (
  publicKey: string
): Promise<string | null> => {
  if (!isValidRecoveryPublicKey(publicKey)) {
    throw new Error('Invalid recovery public key');
  }

  const normalizedKey = publicKey.toLowerCase();

  const result = await sql`
    SELECT id
    FROM users
    WHERE recovery_ed25519_public_key = ${normalizedKey}
    LIMIT 1
  `;

  if (result.length === 0) {
    return null;
  }

  return result[0].id;
};
