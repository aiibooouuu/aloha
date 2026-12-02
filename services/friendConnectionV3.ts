
/**
 * Aloha V3 Friend Connection
 *
 * Coordinates cryptographic setup for a V3 friend connection.
 *
 * Uses:
 * - X25519 for shared-secret agreement.
 * - HKDF-SHA256 for pair-key derivation.
 * - X25519 + Ed25519 for safety-number generation.
 *
 * This module does NOT implement:
 * - Networking
 * - Friend discovery
 * - Presence encryption
 * - Message transport
 * - Persistence
 */

import type {
  DeviceIdentityV3,
} from '@/crypto/deviceIdentityV3';

import {
  derivePairKey,
} from '@/crypto/pairKey';

import {
  createSafetyNumberV3,
} from '@/crypto/safetyNumber';

export type FriendPublicIdentityV3 = {
  deviceId: string;
  x25519PublicKey: string;
  ed25519PublicKey: string;
};

export type FriendConnectionV3 = {
  peerId: string;
  peerX25519PublicKey: string;
  peerEd25519PublicKey: string;
  pairKey: string;
  safetyNumber: string;
};

/**
 * Creates a V3 cryptographic friend connection.
 *
 * Both devices independently derive the same pair key
 * using their own private key and the other device's
 * X25519 public key.
 */
export function createFriendConnectionV3(
  localIdentity: DeviceIdentityV3,
  peerIdentity: FriendPublicIdentityV3,
): FriendConnectionV3 {
  if (
    !peerIdentity.deviceId ||
    peerIdentity.deviceId.trim().length === 0
  ) {
    throw new Error('Invalid peer device ID.');
  }

  if (localIdentity.deviceId === peerIdentity.deviceId) {
    throw new Error('Cannot connect to yourself.');
  }

  if (
    !peerIdentity.x25519PublicKey ||
    !peerIdentity.ed25519PublicKey
  ) {
    throw new Error('Incomplete V3 peer identity.');
  }

  const pairKey = derivePairKey(
    localIdentity.x25519PrivateKey,
    peerIdentity.x25519PublicKey,
  );

  const safetyNumber = createSafetyNumberV3(
    localIdentity.x25519PublicKey,
    localIdentity.ed25519PublicKey,
    peerIdentity.x25519PublicKey,
    peerIdentity.ed25519PublicKey,
  );

  return {
    peerId: peerIdentity.deviceId,
    peerX25519PublicKey: peerIdentity.x25519PublicKey,
    peerEd25519PublicKey: peerIdentity.ed25519PublicKey,
    pairKey,
    safetyNumber,
  };
}
