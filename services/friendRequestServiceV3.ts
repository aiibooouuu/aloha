
/**
 * Aloha V3 Friend Request Service
 *
 * Creates and verifies authenticated V3 friend requests
 * and signed friend-request acceptances.
 *
 * Uses:
 * - X25519 public keys for key agreement.
 * - Ed25519 signatures for sender authentication.
 *
 * This module does NOT implement:
 * - Networking
 * - Friend persistence
 * - Pair-key storage
 * - UI
 */

import { getDeviceIdentityV3 } from '@/crypto/deviceIdentityV3';
import {
  signIdentityPayload,
  verifyIdentitySignature,
} from '@/crypto/identitySigning';

import { getRandomBytes } from '@/crypto/random';
import { getUserProfile } from '@/storage/profile';

// --------------------------------------------------
// Friend request types
// --------------------------------------------------

export type FriendRequestPayloadV3 = {
  version: 3;
  requestId: string;
  senderDeviceId: string;
  recipientDeviceId: string;
  senderName: string;
  x25519PublicKey: string;
  ed25519PublicKey: string;
  createdAt: string;
};

export type SignedFriendRequestV3 = {
  payload: FriendRequestPayloadV3;
  signature: string;
};

// --------------------------------------------------
// Friend acceptance types
// --------------------------------------------------

export type FriendAcceptancePayloadV3 = {
  version: 3;
  requestId: string;
  requesterDeviceId: string;
  accepterDeviceId: string;
  accepterName: string;
  x25519PublicKey: string;
  ed25519PublicKey: string;
  acceptedAt: string;
};

export type SignedFriendAcceptanceV3 = {
  payload: FriendAcceptancePayloadV3;
  signature: string;
};

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function isValidDeviceId(
  deviceId: string,
  ed25519PublicKey: string,
): boolean {
  return (
    deviceId === `aloha_${ed25519PublicKey.slice(0, 32)}`
  );
}

function isValidPublicKey(value: string): boolean {
  return /^[0-9a-f]{64}$/i.test(value);
}

function isValidSignature(value: string): boolean {
  return /^[0-9a-f]{128}$/i.test(value);
}

function serializeRequestPayload(
  payload: FriendRequestPayloadV3,
): string {
  return JSON.stringify({
    version: payload.version,
    requestId: payload.requestId,
    senderDeviceId: payload.senderDeviceId,
    recipientDeviceId: payload.recipientDeviceId,
    senderName: payload.senderName,
    x25519PublicKey: payload.x25519PublicKey,
    ed25519PublicKey: payload.ed25519PublicKey,
    createdAt: payload.createdAt,
  });
}

function serializeAcceptancePayload(
  payload: FriendAcceptancePayloadV3,
): string {
  return JSON.stringify({
    version: payload.version,
    requestId: payload.requestId,
    requesterDeviceId: payload.requesterDeviceId,
    accepterDeviceId: payload.accepterDeviceId,
    accepterName: payload.accepterName,
    x25519PublicKey: payload.x25519PublicKey,
    ed25519PublicKey: payload.ed25519PublicKey,
    acceptedAt: payload.acceptedAt,
  });
}

// --------------------------------------------------
// Friend request creation
// --------------------------------------------------

export async function createFriendRequestV3(
  recipientDeviceId: string,
): Promise<SignedFriendRequestV3> {
  if (
    !recipientDeviceId ||
    recipientDeviceId.trim().length === 0
  ) {
    throw new Error('Recipient device ID is required.');
  }

  const identity = await getDeviceIdentityV3();

  if (!identity) {
    throw new Error('V3 device identity has not been initialized.');
  }

  if (recipientDeviceId === identity.deviceId) {
    throw new Error('Cannot send a friend request to yourself.');
  }

  const profile = await getUserProfile();

  const payload: FriendRequestPayloadV3 = {
    version: 3,
    requestId: bytesToHex(getRandomBytes(16)),
    senderDeviceId: identity.deviceId,
    recipientDeviceId,
    senderName: profile?.name?.trim() || 'Aloha',
    x25519PublicKey: identity.x25519PublicKey,
    ed25519PublicKey: identity.ed25519PublicKey,
    createdAt: new Date().toISOString(),
  };

  const signature = await signIdentityPayload(
    serializeRequestPayload(payload),
  );

  return { payload, signature };
}

// --------------------------------------------------
// Friend request verification
// --------------------------------------------------

export function verifyFriendRequestV3(
  request: SignedFriendRequestV3,
  expectedRecipientDeviceId: string,
): boolean {
  try {
    if (
      !request ||
      typeof request !== 'object' ||
      !request.payload ||
      typeof request.payload !== 'object'
    ) {
      return false;
    }

    const payload = request.payload;

    if (
      payload.version !== 3 ||
      typeof payload.requestId !== 'string' ||
      !/^[0-9a-f]{32}$/i.test(payload.requestId) ||
      typeof payload.senderDeviceId !== 'string' ||
      typeof payload.recipientDeviceId !== 'string' ||
      typeof payload.senderName !== 'string' ||
      payload.senderName.trim().length === 0 ||
      !isValidPublicKey(payload.x25519PublicKey) ||
      !isValidPublicKey(payload.ed25519PublicKey) ||
      typeof payload.createdAt !== 'string' ||
      !isValidSignature(request.signature)
    ) {
      return false;
    }

    if (
      payload.senderDeviceId === expectedRecipientDeviceId ||
      payload.recipientDeviceId !== expectedRecipientDeviceId ||
      !isValidDeviceId(
        payload.senderDeviceId,
        payload.ed25519PublicKey,
      )
    ) {
      return false;
    }

    const createdAt = Date.parse(payload.createdAt);

    if (Number.isNaN(createdAt)) {
      return false;
    }

    const now = Date.now();

    if (
      now - createdAt > 5 * 60 * 1000 ||
      createdAt - now > 60 * 1000
    ) {
      return false;
    }

    return verifyIdentitySignature(
      serializeRequestPayload(payload),
      request.signature,
      payload.ed25519PublicKey,
    );
  } catch {
    return false;
  }
}

// --------------------------------------------------
// Friend acceptance creation
// --------------------------------------------------

export async function createFriendAcceptanceV3(
  request: SignedFriendRequestV3,
): Promise<SignedFriendAcceptanceV3> {
  const identity = await getDeviceIdentityV3();

  if (!identity) {
    throw new Error('V3 device identity has not been initialized.');
  }

  // Only accept a valid request addressed to this device.
  if (!verifyFriendRequestV3(request, identity.deviceId)) {
    throw new Error('Cannot accept an invalid friend request.');
  }

  const profile = await getUserProfile();

  const payload: FriendAcceptancePayloadV3 = {
    version: 3,
    requestId: request.payload.requestId,
    requesterDeviceId: request.payload.senderDeviceId,
    accepterDeviceId: identity.deviceId,
    accepterName: profile?.name?.trim() || 'Aloha',
    x25519PublicKey: identity.x25519PublicKey,
    ed25519PublicKey: identity.ed25519PublicKey,
    acceptedAt: new Date().toISOString(),
  };

  const signature = await signIdentityPayload(
    serializeAcceptancePayload(payload),
  );

  return { payload, signature };
}

// --------------------------------------------------
// Friend acceptance verification
// --------------------------------------------------

export function verifyFriendAcceptanceV3(
  acceptance: SignedFriendAcceptanceV3,
  originalRequest: SignedFriendRequestV3,
  expectedRequesterDeviceId: string,
): boolean {
  try {
    if (
      !acceptance ||
      !acceptance.payload ||
      !originalRequest ||
      !originalRequest.payload
    ) {
      return false;
    }

    const payload = acceptance.payload;
    const request = originalRequest.payload;

    if (
      payload.version !== 3 ||
      typeof payload.requestId !== 'string' ||
      !/^[0-9a-f]{32}$/i.test(payload.requestId) ||
      typeof payload.requesterDeviceId !== 'string' ||
      typeof payload.accepterDeviceId !== 'string' ||
      typeof payload.accepterName !== 'string' ||
      payload.accepterName.trim().length === 0 ||
      !isValidPublicKey(payload.x25519PublicKey) ||
      !isValidPublicKey(payload.ed25519PublicKey) ||
      typeof payload.acceptedAt !== 'string' ||
      !isValidSignature(acceptance.signature)
    ) {
      return false;
    }

    // The acceptance must refer to the original request.
    if (
      payload.requestId !== request.requestId ||
      payload.requesterDeviceId !== expectedRequesterDeviceId ||
      payload.requesterDeviceId !== request.senderDeviceId ||
      payload.accepterDeviceId !== request.recipientDeviceId ||
      payload.accepterDeviceId === payload.requesterDeviceId
    ) {
      return false;
    }

    // Bind the accepter's claimed device ID to their public key.
    if (
      !isValidDeviceId(
        payload.accepterDeviceId,
        payload.ed25519PublicKey,
      )
    ) {
      return false;
    }

    const acceptedAt = Date.parse(payload.acceptedAt);

    if (Number.isNaN(acceptedAt)) {
      return false;
    }

    const now = Date.now();

    if (
      acceptedAt > now + 60 * 1000 ||
      now - acceptedAt > 5 * 60 * 1000
    ) {
      return false;
    }

    return verifyIdentitySignature(
      serializeAcceptancePayload(payload),
      acceptance.signature,
      payload.ed25519PublicKey,
    );
  } catch {
    return false;
  }
}
