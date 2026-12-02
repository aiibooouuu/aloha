
/**
 * Aloha V3 Device Identity
 *
 * X25519:
 *   Used for pair-key agreement.
 *
 * Ed25519:
 *   Used for signing and identity verification.
 *
 * Private keys:
 *   Stored separately through SecureStore.
 *
 * Public identity:
 *   Persisted in AsyncStorage.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { x25519, ed25519 } from '@noble/curves/ed25519.js';

import { STORAGE_KEYS } from '@/storage/storage';

import { getRandomBytes } from '@/crypto/random';

import {
  getX25519PrivateKey,
  saveX25519PrivateKey,
  removeX25519PrivateKey,
  getEd25519PrivateKey,
  saveEd25519PrivateKey,
  removeEd25519PrivateKey,
} from '@/storage/secureIdentity';

export type DeviceIdentityV3 = {
  deviceId: string;
  x25519PublicKey: string;
  ed25519PublicKey: string;
  x25519PrivateKey: string;
  ed25519PrivateKey: string;
  createdAt: string;
};

type StoredDeviceIdentityV3 = {
  deviceId: string;
  x25519PublicKey: string;
  ed25519PublicKey: string;
  createdAt: string;
};

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(value: string): Uint8Array {
  if (
    value.length === 0 ||
    value.length % 2 !== 0 ||
    !/^[0-9a-f]+$/i.test(value)
  ) {
    throw new Error('Invalid hexadecimal value.');
  }

  const bytes = new Uint8Array(value.length / 2);

  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(
      value.slice(index * 2, index * 2 + 2),
      16,
    );
  }

  return bytes;
}

function createDeviceId(ed25519PublicKey: string): string {
  return `aloha_${ed25519PublicKey.slice(0, 32)}`;
}

function isStoredIdentityV3(
  value: unknown,
): value is StoredDeviceIdentityV3 {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const identity = value as Partial<StoredDeviceIdentityV3>;

  return (
    typeof identity.deviceId === 'string' &&
    identity.deviceId.length > 0 &&
    typeof identity.x25519PublicKey === 'string' &&
    /^[0-9a-f]{64}$/i.test(identity.x25519PublicKey) &&
    typeof identity.ed25519PublicKey === 'string' &&
    /^[0-9a-f]{64}$/i.test(identity.ed25519PublicKey) &&
    typeof identity.createdAt === 'string' &&
    !Number.isNaN(Date.parse(identity.createdAt))
  );
}

async function getStoredIdentityV3(): Promise<
  StoredDeviceIdentityV3 | null
> {
  try {
    const value = await AsyncStorage.getItem(
      STORAGE_KEYS.identityV3,
    );

    if (!value) {
      return null;
    }

    const parsed: unknown = JSON.parse(value);

    if (!isStoredIdentityV3(parsed)) {
      throw new Error('Stored V3 identity has an invalid format.');
    }

    return parsed;
  } catch (error) {
    console.error('Failed to read V3 identity:', error);
    throw error;
  }
}

async function saveStoredIdentityV3(
  identity: StoredDeviceIdentityV3,
): Promise<void> {
  await AsyncStorage.setItem(
    STORAGE_KEYS.identityV3,
    JSON.stringify(identity),
  );
}

function createKeypairs() {
  const x25519Keys = x25519.keygen(getRandomBytes(32));
  const ed25519Keys = ed25519.keygen(getRandomBytes(32));

  const x25519PrivateKey = bytesToHex(
    x25519Keys.secretKey,
  );

  const x25519PublicKey = bytesToHex(
    x25519Keys.publicKey,
  );

  const ed25519PrivateKey = bytesToHex(
    ed25519Keys.secretKey,
  );

  const ed25519PublicKey = bytesToHex(
    ed25519Keys.publicKey,
  );

  const deviceId = createDeviceId(ed25519PublicKey);

  return {
    stored: {
      deviceId,
      x25519PublicKey,
      ed25519PublicKey,
      createdAt: new Date().toISOString(),
    },
    x25519PrivateKey,
    ed25519PrivateKey,
  };
}

/**
 * Loads and validates the existing V3 identity.
 */
export async function getDeviceIdentityV3(): Promise<
  DeviceIdentityV3 | null
> {
  const stored = await getStoredIdentityV3();

  if (!stored) {
    return null;
  }

  const [
    x25519PrivateKey,
    ed25519PrivateKey,
  ] = await Promise.all([
    getX25519PrivateKey(),
    getEd25519PrivateKey(),
  ]);

  if (!x25519PrivateKey || !ed25519PrivateKey) {
    return null;
  }

  try {
    const derivedX25519PublicKey = bytesToHex(
      x25519.getPublicKey(
        hexToBytes(x25519PrivateKey),
      ),
    );

    const derivedEd25519PublicKey = bytesToHex(
      ed25519.getPublicKey(
        hexToBytes(ed25519PrivateKey),
      ),
    );

    if (
      derivedX25519PublicKey !== stored.x25519PublicKey.toLowerCase() ||
      derivedEd25519PublicKey !== stored.ed25519PublicKey.toLowerCase()
    ) {
      return null;
    }

    return {
      ...stored,
      x25519PrivateKey,
      ed25519PrivateKey,
    };
  } catch {
    return null;
  }
}

/**
 * Creates a V3 identity if one does not already exist.
 */
export async function createDeviceIdentityV3(): Promise<
  DeviceIdentityV3
> {
  const existing = await getDeviceIdentityV3();

  if (existing) {
    return existing;
  }

  const stored = await getStoredIdentityV3();

  // Never silently replace an identity with missing or invalid keys.
  if (stored) {
    throw new Error(
      'Existing V3 identity could not be validated. ' +
      'Identity recovery is required.',
    );
  }

  const {
    stored: newStoredIdentity,
    x25519PrivateKey,
    ed25519PrivateKey,
  } = createKeypairs();

  try {
    await saveX25519PrivateKey(x25519PrivateKey);

    await saveEd25519PrivateKey(ed25519PrivateKey);

    await saveStoredIdentityV3(newStoredIdentity);
  } catch (error) {
    await Promise.allSettled([
      removeX25519PrivateKey(),
      removeEd25519PrivateKey(),
    ]);

    throw error;
  }

  return {
    ...newStoredIdentity,
    x25519PrivateKey,
    ed25519PrivateKey,
  };
}

export async function initializeDeviceIdentityV3(): Promise<
  DeviceIdentityV3
> {
  return createDeviceIdentityV3();
}

export async function hasDeviceIdentityV3(): Promise<boolean> {
  const identity = await getDeviceIdentityV3();

  return identity !== null;
}


/**
 * Restores an existing V3 identity from a validated backup.
 *
 * This must only be called after the backup signature,
 * encryption and payload validation have succeeded.
 *
 * It never generates a new identity or silently replaces
 * an existing, different identity.
 */
export async function restoreDeviceIdentityV3(
  identity: DeviceIdentityV3,
): Promise<DeviceIdentityV3> {
  // 1. Validate key formats.
  if (
    !/^[0-9a-f]{64}$/i.test(identity.x25519PrivateKey) ||
    !/^[0-9a-f]{64}$/i.test(identity.x25519PublicKey) ||
    !/^[0-9a-f]{64}$/i.test(identity.ed25519PrivateKey) ||
    !/^[0-9a-f]{64}$/i.test(identity.ed25519PublicKey)
  ) {
    throw new Error('Invalid identity key format.');
  }

  // 2. Validate the creation timestamp.
  if (
    !identity.createdAt ||
    Number.isNaN(Date.parse(identity.createdAt))
  ) {
    throw new Error('Invalid identity creation timestamp.');
  }

  // 3. Verify that the private keys match their public keys.
  const derivedX25519PublicKey = bytesToHex(
    x25519.getPublicKey(
      hexToBytes(identity.x25519PrivateKey),
    ),
  );

  const derivedEd25519PublicKey = bytesToHex(
    ed25519.getPublicKey(
      hexToBytes(identity.ed25519PrivateKey),
    ),
  );

  if (
    derivedX25519PublicKey !== identity.x25519PublicKey.toLowerCase() ||
    derivedEd25519PublicKey !== identity.ed25519PublicKey.toLowerCase()
  ) {
    throw new Error(
      'Identity private keys do not match their public keys.',
    );
  }

  // 4. Verify that the device ID belongs to this identity.
  const expectedDeviceId = createDeviceId(
    identity.ed25519PublicKey.toLowerCase(),
  );

  if (identity.deviceId !== expectedDeviceId) {
    throw new Error('Identity device ID does not match its public key.');
  }

  // 5. Do not overwrite an existing identity.
  const existingStoredIdentity = await getStoredIdentityV3();

  if (existingStoredIdentity) {
    const existingIdentity = await getDeviceIdentityV3();

    if (
      existingIdentity &&
      existingIdentity.deviceId === identity.deviceId &&
      existingIdentity.x25519PublicKey.toLowerCase() ===
        identity.x25519PublicKey.toLowerCase() &&
      existingIdentity.ed25519PublicKey.toLowerCase() ===
        identity.ed25519PublicKey.toLowerCase()
    ) {
      return existingIdentity;
    }

    throw new Error(
      'A different or invalid V3 identity already exists on this device.',
    );
  }

  // Avoid overwriting orphaned private keys from an incomplete
  // previous identity-storage operation.
  const [existingX25519Key, existingEd25519Key] =
    await Promise.all([
      getX25519PrivateKey(),
      getEd25519PrivateKey(),
    ]);

  if (existingX25519Key || existingEd25519Key) {
    throw new Error(
      'Existing private identity keys were found without a valid identity record.',
    );
  }

  // 6. Restore the original identity.
  try {
    await saveX25519PrivateKey(
      identity.x25519PrivateKey.toLowerCase(),
    );

    await saveEd25519PrivateKey(
      identity.ed25519PrivateKey.toLowerCase(),
    );

    await saveStoredIdentityV3({
      deviceId: identity.deviceId,
      x25519PublicKey: identity.x25519PublicKey.toLowerCase(),
      ed25519PublicKey: identity.ed25519PublicKey.toLowerCase(),
      createdAt: identity.createdAt,
    });
  } catch (error) {
    // Roll back partial writes.
    await Promise.allSettled([
      removeX25519PrivateKey(),
      removeEd25519PrivateKey(),
      AsyncStorage.removeItem(STORAGE_KEYS.identityV3),
    ]);

    throw error;
  }

  // 7. Return the restored identity.
  return {
    ...identity,
    x25519PrivateKey: identity.x25519PrivateKey.toLowerCase(),
    x25519PublicKey: identity.x25519PublicKey.toLowerCase(),
    ed25519PrivateKey: identity.ed25519PrivateKey.toLowerCase(),
    ed25519PublicKey: identity.ed25519PublicKey.toLowerCase(),
  };
}
