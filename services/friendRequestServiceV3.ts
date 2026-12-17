
import type {
  FriendInvite,
  FriendRequestPayloadV3,
  SignedFriendRequestV3,
  FriendAcceptancePayloadV3,
  SignedFriendAcceptanceV3,
} from '@/types/friends';

import { getDeviceIdentityV3 } from '@/crypto/deviceIdentityV3';
import {
  signIdentityPayload,
  verifyIdentitySignature,
} from '@/crypto/identitySigning';
import { getRandomBytes } from '@/crypto/random';
import { getDeviceIdentity } from '@/storage/identity';
import { getUserProfile } from '@/storage/profile';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function isValidDeviceId(deviceId: string, ed25519PublicKey: string): boolean {
  return deviceId === `aloha_${ed25519PublicKey.slice(0, 32)}`;
}

function isValidPublicKey(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{64}$/i.test(value);
}

function isValidSignature(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{128}$/i.test(value);
}

function isValidLegacyIdentity(peerId: string, publicKey: string): boolean {
  return (
    typeof peerId === 'string' &&
    peerId === `peer_${publicKey.slice(0, 32)}` &&
    /^[0-9a-f]{66}$/i.test(publicKey)
  );
}

function serializeRequestPayload(payload: FriendRequestPayloadV3): string {
  return JSON.stringify({
    version: payload.version,
    requestId: payload.requestId,
    senderDeviceId: payload.senderDeviceId,
    recipientDeviceId: payload.recipientDeviceId,
    senderPeerId: payload.senderPeerId,
    senderLegacyPublicKey: payload.senderLegacyPublicKey,
    recipientPeerId: payload.recipientPeerId,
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
    requesterPeerId: payload.requesterPeerId,
    accepterPeerId: payload.accepterPeerId,
    accepterLegacyPublicKey: payload.accepterLegacyPublicKey,
    accepterName: payload.accepterName,
    x25519PublicKey: payload.x25519PublicKey,
    ed25519PublicKey: payload.ed25519PublicKey,
    acceptedAt: payload.acceptedAt,
  });
}

export async function createFriendRequestV3(
  invite: FriendInvite,
): Promise<SignedFriendRequestV3> {
  if (!invite.deviceId || !invite.peerId || !invite.identityPublicKey) {
    throw new Error('Invite is missing required identity information.');
  }

  if (
    !invite.x25519PublicKey ||
    !invite.ed25519PublicKey ||
    !isValidPublicKey(invite.x25519PublicKey) ||
    !isValidPublicKey(invite.ed25519PublicKey)
  ) {
    throw new Error('Invite is missing valid V3 public keys.');
  }

  if (!isValidLegacyIdentity(invite.peerId, invite.identityPublicKey)) {
    throw new Error('Invite contains an invalid legacy identity.');
  }

  const v3Identity = await getDeviceIdentityV3();
  const legacyIdentity = await getDeviceIdentity();

  if (!v3Identity || !legacyIdentity) {
    throw new Error('Device identity has not been initialized.');
  }

  if (invite.deviceId === v3Identity.deviceId || invite.peerId === legacyIdentity.peerId) {
    throw new Error('Cannot send a friend request to yourself.');
  }

  if (!isValidLegacyIdentity(legacyIdentity.peerId, legacyIdentity.publicKey)) {
    throw new Error('Local legacy identity is invalid.');
  }

  const profile = await getUserProfile();

  const payload: FriendRequestPayloadV3 = {
    version: 3,
    requestId: bytesToHex(getRandomBytes(16)),
    senderDeviceId: v3Identity.deviceId,
    recipientDeviceId: invite.deviceId,
    senderPeerId: legacyIdentity.peerId,
    senderLegacyPublicKey: legacyIdentity.publicKey,
    recipientPeerId: invite.peerId,
    senderName: profile?.name?.trim() || 'Aloha',
    x25519PublicKey: v3Identity.x25519PublicKey,
    ed25519PublicKey: v3Identity.ed25519PublicKey,
    createdAt: new Date().toISOString(),
  };

  const signature = await signIdentityPayload(serializeRequestPayload(payload));
  return { payload, signature };
}

export function verifyFriendRequestV3(
  request: SignedFriendRequestV3,
  expectedRecipientDeviceId: string,
  expectedRecipientPeerId: string,
): boolean {
  try {
    if (!request || typeof request !== 'object' || !request.payload) return false;

    const p = request.payload;

    if (
      p.version !== 3 ||
      typeof p.requestId !== 'string' ||
      !/^[0-9a-f]{32}$/i.test(p.requestId) ||
      typeof p.senderDeviceId !== 'string' ||
      typeof p.recipientDeviceId !== 'string' ||
      typeof p.senderPeerId !== 'string' ||
      typeof p.senderLegacyPublicKey !== 'string' ||
      typeof p.recipientPeerId !== 'string' ||
      typeof p.senderName !== 'string' ||
      !p.senderName.trim() ||
      !isValidPublicKey(p.x25519PublicKey) ||
      !isValidPublicKey(p.ed25519PublicKey) ||
      !isValidSignature(request.signature) ||
      !isValidLegacyIdentity(p.senderPeerId, p.senderLegacyPublicKey)
    ) {
      return false;
    }

    if (
      p.senderDeviceId === expectedRecipientDeviceId ||
      p.recipientDeviceId !== expectedRecipientDeviceId ||
      p.recipientPeerId !== expectedRecipientPeerId ||
      !isValidDeviceId(p.senderDeviceId, p.ed25519PublicKey)
    ) {
      return false;
    }

    const createdAt = Date.parse(p.createdAt);
    const now = Date.now();

    if (
      Number.isNaN(createdAt) ||
      now - createdAt > 5 * 60 * 1000 ||
      createdAt - now > 60 * 1000
    ) {
      return false;
    }

    return verifyIdentitySignature(
      serializeRequestPayload(p),
      request.signature,
      p.ed25519PublicKey,
    );
  } catch {
    return false;
  }
}

export async function createFriendAcceptanceV3(
  request: SignedFriendRequestV3,
): Promise<SignedFriendAcceptanceV3> {
  const v3Identity = await getDeviceIdentityV3();
  const legacyIdentity = await getDeviceIdentity();

  if (!v3Identity || !legacyIdentity) {
    throw new Error('Device identity has not been initialized.');
  }

  if (
    !verifyFriendRequestV3(
      request,
      v3Identity.deviceId,
      legacyIdentity.peerId,
    )
  ) {
    throw new Error('Cannot accept an invalid friend request.');
  }

  if (!isValidLegacyIdentity(legacyIdentity.peerId, legacyIdentity.publicKey)) {
    throw new Error('Local legacy identity is invalid.');
  }

  const profile = await getUserProfile();
  const p = request.payload;

  const payload: FriendAcceptancePayloadV3 = {
    version: 3,
    requestId: p.requestId,
    requesterDeviceId: p.senderDeviceId,
    accepterDeviceId: v3Identity.deviceId,
    requesterPeerId: p.senderPeerId,
    accepterPeerId: legacyIdentity.peerId,
    accepterLegacyPublicKey: legacyIdentity.publicKey,
    accepterName: profile?.name?.trim() || 'Aloha',
    x25519PublicKey: v3Identity.x25519PublicKey,
    ed25519PublicKey: v3Identity.ed25519PublicKey,
    acceptedAt: new Date().toISOString(),
  };

  const signature = await signIdentityPayload(
    serializeAcceptancePayload(payload),
  );

  return { payload, signature };
}

export function verifyFriendAcceptanceV3(
  acceptance: SignedFriendAcceptanceV3,
  originalRequest: SignedFriendRequestV3,
  expectedRequesterDeviceId: string,
  expectedRequesterPeerId: string,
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

    const p = acceptance.payload;
    const r = originalRequest.payload;

    if (
      p.version !== 3 ||
      typeof p.requestId !== 'string' ||
      !/^[0-9a-f]{32}$/i.test(p.requestId) ||
      typeof p.requesterDeviceId !== 'string' ||
      typeof p.accepterDeviceId !== 'string' ||
      typeof p.requesterPeerId !== 'string' ||
      typeof p.accepterPeerId !== 'string' ||
      typeof p.accepterLegacyPublicKey !== 'string' ||
      typeof p.accepterName !== 'string' ||
      !p.accepterName.trim() ||
      !isValidPublicKey(p.x25519PublicKey) ||
      !isValidPublicKey(p.ed25519PublicKey) ||
      !isValidSignature(acceptance.signature) ||
      !isValidLegacyIdentity(p.accepterPeerId, p.accepterLegacyPublicKey)
    ) {
      return false;
    }

    if (
      p.requestId !== r.requestId ||
      p.requesterDeviceId !== expectedRequesterDeviceId ||
      p.requesterDeviceId !== r.senderDeviceId ||
      p.accepterDeviceId !== r.recipientDeviceId ||
      p.requesterPeerId !== expectedRequesterPeerId ||
      p.requesterPeerId !== r.senderPeerId ||
      p.accepterPeerId !== r.recipientPeerId ||
      p.accepterDeviceId === p.requesterDeviceId ||
      !isValidDeviceId(p.accepterDeviceId, p.ed25519PublicKey)
    ) {
      return false;
    }

    const acceptedAt = Date.parse(p.acceptedAt);
    const now = Date.now();

    if (
      Number.isNaN(acceptedAt) ||
      acceptedAt > now + 60 * 1000 ||
      now - acceptedAt > 5 * 60 * 1000
    ) {
      return false;
    }

    return verifyIdentitySignature(
      serializeAcceptancePayload(p),
      acceptance.signature,
      p.ed25519PublicKey,
    );
  } catch {
    return false;
  }
}
