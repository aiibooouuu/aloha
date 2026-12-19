
/**
 * Aloha Friend Request Manager
 *
 * Coordinates V3-authenticated pairing, local persistence,
 * and legacy peerId-based relay delivery.
 */

import type {
  Friend,
  FriendInvite,
  FriendRequest,
  FriendRequestAccepted,
  FriendRemoved,
} from '@/types/friends';

import {
  addFriend,
  addFriendRequest,
  getFriend,
  getFriendRequests,
  getFriends,
  removeFriend,
  removeFriendRequest,
} from '@/storage/friends';

import {
  createFriendAcceptanceV3,
  createFriendRequestV3,
  verifyFriendAcceptanceV3,
  verifyFriendRequestV3,
} from '@/services/friendRequestServiceV3';

import { AlohaFriendRequestTransport } from '@/services/friendRequestTransport';
import { getDeviceIdentity } from '@/storage/identity';
import { getDeviceIdentityV3 } from '@/crypto/deviceIdentityV3';
import { NETWORK_CONFIG } from '@/constants/network';
import { getUserProfile } from '@/storage/profile';

import { authenticateDevice, getCurrentSession } from '@/services/authService';
import { clearAuthSession } from '@/storage/session';

let transport: AlohaFriendRequestTransport | null = null;
let initializedPeerId: string | null = null;

const requestCallbacks = new Set<
  (request: FriendRequest) => void | Promise<void>
>();

const requestAcceptedCallbacks = new Set<
  (acceptance: FriendRequestAccepted) => void | Promise<void>
>();

const friendRemovedCallbacks = new Set<
  (removal: FriendRemoved) => void | Promise<void>
>();

async function runCallbacks<T>(
  callbacks: Set<(value: T) => void | Promise<void>>,
  value: T,
  label: string,
): Promise<void> {
  await Promise.all(
    Array.from(callbacks).map(async (callback) => {
      try {
        await callback(value);
      } catch (error) {
        console.error(`[Aloha] ${label} callback failed:`, error);
      }
    }),
  );
}

async function getLocalIdentities() {
  const [legacy, v3] = await Promise.all([
    getDeviceIdentity(),
    getDeviceIdentityV3(),
  ]);

  if (!legacy || !v3) {
    throw new Error('Both legacy and V3 device identities are required.');
  }

  return { legacy, v3 };
}

function requestMatchesSignedPayload(request: FriendRequest): boolean {
  const signed = request.signedRequestV3;

  if (!signed) return false;

  const p = signed.payload;

  return (
    request.id === p.requestId &&
    request.peerId === p.senderPeerId &&
    request.identityPublicKey === p.senderLegacyPublicKey &&
    request.deviceId === p.senderDeviceId &&
    request.x25519PublicKey === p.x25519PublicKey &&
    request.ed25519PublicKey === p.ed25519PublicKey &&
    request.name === p.senderName
  );
}

async function syncAcceptedFriendship(
    signedRequest: NonNullable<FriendRequest['signedRequestV3']>,
    signedAcceptance: NonNullable<FriendRequestAccepted['signedAcceptanceV3']>,
): Promise<void> {
    const attempt = async (token: string) => {
        return fetch(`${NETWORK_CONFIG.apiUrl}/friends/sync-accepted`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
                signedRequest,
                signedAcceptance,
            }),
        });
    };

    try {
        const session = await getCurrentSession();
        let response = await attempt(
            session?.token ?? (await authenticateDevice()).token,
        );

        if (response.status === 401) {
            await clearAuthSession();
            response = await attempt((await authenticateDevice()).token);
        }

        if (!response.ok) {
            const data = await response.json().catch(() => null);
            throw new Error(
                `Friendship sync failed (${response.status}): ${
                    data && typeof data === 'object' && 'error' in data
                        ? String(data.error)
                        : 'Unknown server error'
                }`,
            );
        }

        console.info('[Aloha] Accepted friendship synced with server.');
    } catch (error) {
        // Local friendship and relay acceptance remain intact.
        // The sync can be retried when the acceptance is processed again.
        console.error('[Aloha] Backend friendship sync failed:', error);
    }
}

async function saveAcceptedFriend(
  friendData: Omit<Friend, 'id' | 'addedAt' | 'updatedAt'> & {
    id: string;
    addedAt?: string;
    updatedAt?: string;
  },
): Promise<Friend> {
  const existing = await getFriend(friendData.id);
  const now = new Date().toISOString();

  const friend: Friend = {
    ...existing,
    ...friendData,
    id: friendData.id,
    addedAt: existing?.addedAt ?? friendData.addedAt ?? now,
    updatedAt: now,

    // Preserve the user's existing City preferences.
    houseIndex: existing?.houseIndex,
    hidden: existing?.hidden,
    presence: existing?.presence ?? null,
  };

  await addFriend(friend);
  return friend;
}

export async function initializeFriendRequestManager(
  onRequest?: (request: FriendRequest) => void | Promise<void>,
  onRequestAccepted?: (
    acceptance: FriendRequestAccepted,
  ) => void | Promise<void>,
  onFriendRemoved?: (removal: FriendRemoved) => void | Promise<void>,
): Promise<void> {
  const { legacy } = await getLocalIdentities();

  if (onRequest) requestCallbacks.add(onRequest);
  if (onRequestAccepted) requestAcceptedCallbacks.add(onRequestAccepted);
  if (onFriendRemoved) friendRemovedCallbacks.add(onFriendRemoved);

  if (transport && initializedPeerId === legacy.peerId) {
    return;
  }

  if (transport) {
    transport.disconnect();
    transport = null;
  }

  transport = new AlohaFriendRequestTransport({
    url: NETWORK_CONFIG.relayUrl,
    peerId: legacy.peerId,

    onRequest: async (request) => {
      try {
        const { legacy: localLegacy, v3: localV3 } =
          await getLocalIdentities();

        if (
          !requestMatchesSignedPayload(request) ||
          !request.signedRequestV3 ||
          !verifyFriendRequestV3(
            request.signedRequestV3,
            localV3.deviceId,
            localLegacy.peerId,
          )
        ) {
          console.warn('[Aloha] Rejected unauthenticated friend request.');
          return;
        }

        const existingRequests = await getFriendRequests();

        const duplicate = existingRequests.find(
          (entry) =>
            entry.id === request.id &&
            entry.peerId === request.peerId &&
            entry.direction === 'incoming',
        );

        if (duplicate) return;

        const conflicting = existingRequests.find(
          (entry) =>
            entry.peerId === request.peerId &&
            entry.direction === 'incoming',
        );

        if (conflicting) {
          console.warn('[Aloha] Ignored a second pending request from this peer.');
          return;
        }

        await addFriendRequest(request);
        await runCallbacks(requestCallbacks, request, 'Friend request');
      } catch (error) {
        console.error('[Aloha] Failed to process incoming friend request:', error);
      }
    },

    onRequestAccepted: async (acceptance) => {
      try {
        await handleFriendRequestAccepted(acceptance);
        await runCallbacks(
          requestAcceptedCallbacks,
          acceptance,
          'Friend acceptance',
        );
      } catch (error) {
        console.error('[Aloha] Failed to process friend acceptance:', error);
      }
    },

    onFriendRemoved: async (removal) => {
      await handleFriendRemoved(removal);
      await runCallbacks(friendRemovedCallbacks, removal, 'Friend removal');
    },
  });

  initializedPeerId = legacy.peerId;
  transport.connect();
}

export async function sendFriendRequest(
  invite: FriendInvite,
): Promise<FriendRequest> {
  const { legacy, v3 } = await getLocalIdentities();

  if (!invite.deviceId || !invite.peerId) {
    throw new Error('This invite does not contain a complete V3 identity.');
  }

  if (
    invite.peerId === legacy.peerId ||
    invite.deviceId === v3.deviceId
  ) {
    throw new Error('Cannot send a friend request to yourself.');
  }

const existingFriends = await getFriends();

  if (existingFriends.some((friend) => friend.peerId === invite.peerId)) {
    throw new Error('This person is already your friend.');
  }

  const existingRequests = await getFriendRequests();

  if (
    existingRequests.some(
      (request) =>
        request.direction === 'outgoing' &&
        request.signedRequestV3?.payload.recipientPeerId ===
          invite.peerId,
    )
  ) {
    throw new Error('A friend request to this person is already pending.');
  }

  await initializeFriendRequestManager();
  await waitForTransportConnection();

  if (!transport) {
    throw new Error('Friend request transport is unavailable.');
  }

  const signedRequestV3 = await createFriendRequestV3(invite);
  const payload = signedRequestV3.payload;

  const request: FriendRequest = {
    id: payload.requestId,
    peerId: legacy.peerId,
    name: payload.senderName,
    avatarUri: null,
    avatarSeed: payload.senderName,
    identityPublicKey: legacy.publicKey,
    deviceId: v3.deviceId,
    x25519PublicKey: v3.x25519PublicKey,
    ed25519PublicKey: v3.ed25519PublicKey,
    direction: 'outgoing',
    createdAt: payload.createdAt,
    signedRequestV3,
  };

  await addFriendRequest(request);
  transport.sendFriendRequest(request, invite.peerId);

  return request;
}

export async function acceptFriendRequest(
  request: FriendRequest,
): Promise<Friend> {
  const { legacy, v3 } = await getLocalIdentities();

  if (request.direction !== 'incoming') {
    throw new Error('Only incoming friend requests can be accepted.');
  }

  if (!requestMatchesSignedPayload(request) || !request.signedRequestV3) {
    throw new Error('Friend request is missing its authenticated V3 payload.');
  }

  if (
    !verifyFriendRequestV3(
      request.signedRequestV3,
      v3.deviceId,
      legacy.peerId,
    )
  ) {
    throw new Error('Friend request signature or identity binding is invalid.');
  }

  await initializeFriendRequestManager();
  await waitForTransportConnection();

  if (!transport) {
    throw new Error('Friend request transport is unavailable.');
  }

  const signedAcceptanceV3 = await createFriendAcceptanceV3(
    request.signedRequestV3,
  );

  const p = signedAcceptanceV3.payload;
  const now = p.acceptedAt;

  await syncAcceptedFriendship(
      request.signedRequestV3,
      signedAcceptanceV3,
  );
  const acceptance: FriendRequestAccepted = {
    requestId: p.requestId,
    accepterPeerId: p.accepterPeerId,
    accepterName: p.accepterName,
    accepterAvatarUri: null,
    accepterAvatarSeed: p.accepterName,
    accepterIdentityPublicKey: p.accepterLegacyPublicKey,
    accepterDeviceId: p.accepterDeviceId,
    accepterX25519PublicKey: p.x25519PublicKey,
    accepterEd25519PublicKey: p.ed25519PublicKey,
    signedAcceptanceV3,
    acceptedAt: now,
  };

  const friend = await saveAcceptedFriend({
    id: request.peerId,
    peerId: request.peerId,
    name: request.name,
    avatarUri: request.avatarUri,
    avatarSeed: request.avatarSeed ?? request.name,
    identityPublicKey: request.identityPublicKey,
    deviceId: request.deviceId,
    x25519PublicKey: request.x25519PublicKey,
    ed25519PublicKey: request.ed25519PublicKey,
    status: 'offline',
    activity: 'New friend',
    lastSeenAt: null,
    connectionState: 'connected',
    safetyNumber: null,
    safetyNumberVerified: false,
  });

  await removeFriendRequest(request.id);
  transport.sendFriendRequestAccepted(acceptance, request.peerId);

  return friend;
}

export async function removeFriendConnection(
  friend: Friend,
): Promise<void> {
  const { legacy } = await getLocalIdentities();

  if (friend.peerId === legacy.peerId) { 
    throw new Error('Cannot remove yourself as a friend.');
  }

  await initializeFriendRequestManager();
  await waitForTransportConnection();

  if (!transport) {
    throw new Error('Friend request transport is unavailable.');
  }

  await removeFriend(friend.id);

  const removal: FriendRemoved = {
    peerId: legacy.peerId,
    removedAt: new Date().toISOString(),
  };

  transport.sendFriendRemoved(removal, friend.peerId);
}

async function handleFriendRequestAccepted(
  acceptance: FriendRequestAccepted,
): Promise<void> {
  const { legacy, v3 } = await getLocalIdentities();

  const requests = await getFriendRequests();

  const originalRequest = requests.find(
    (request) =>
      request.id === acceptance.requestId &&
      request.direction === 'outgoing' &&
      request.signedRequestV3?.payload.recipientPeerId ===
        acceptance.accepterPeerId,
  );
  if (!originalRequest?.signedRequestV3) {
    throw new Error('Original outgoing signed request was not found.');
  }

  const signedAcceptance = acceptance.signedAcceptanceV3;

  if (!signedAcceptance) {
    throw new Error('Acceptance is missing its signed V3 payload.');
  }

  if (
    !verifyFriendAcceptanceV3(
      signedAcceptance,
      originalRequest.signedRequestV3,
      v3.deviceId,
      legacy.peerId,
    )
  ) {
    throw new Error('Friend acceptance signature or identity binding is invalid.');
  }

  const p = signedAcceptance.payload;

  if (
    acceptance.accepterPeerId !== p.accepterPeerId ||
    acceptance.accepterIdentityPublicKey !== p.accepterLegacyPublicKey ||
    acceptance.accepterDeviceId !== p.accepterDeviceId
  ) {
    throw new Error('Acceptance envelope does not match its signed payload.');
  }

  await syncAcceptedFriendship(
    originalRequest.signedRequestV3,
    signedAcceptance,
  );

  await saveAcceptedFriend({
    id: p.accepterPeerId,
    peerId: p.accepterPeerId,
    name: p.accepterName,
    avatarUri: null,
    avatarSeed: p.accepterName,
    identityPublicKey: p.accepterLegacyPublicKey,
    deviceId: p.accepterDeviceId,
    x25519PublicKey: p.x25519PublicKey,
    ed25519PublicKey: p.ed25519PublicKey,
    status: 'offline',
    activity: 'New friend',
    lastSeenAt: null,
    connectionState: 'connected',
    safetyNumber: null,
    safetyNumberVerified: false,
    addedAt: p.acceptedAt,
  });

  await removeFriendRequest(acceptance.requestId);
}

async function handleFriendRemoved(removal: FriendRemoved): Promise<void> {
  await removeFriend(removal.peerId);
}

export function disconnectFriendRequestManager(): void {
  if (transport) {
    transport.disconnect();
    transport = null;
  }

  initializedPeerId = null;
}

export function isFriendRequestManagerConnected(): boolean {
  return transport !== null && transport.getState() === 'connected';
}

function waitForTransportConnection(timeoutMs = 10000): Promise<void> {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();

    const check = () => {
      if (!transport) {
        reject(new Error('Friend request transport is unavailable.'));
        return;
      }

      if (transport.getState() === 'connected') {
        resolve();
        return;
      }

      if (Date.now() - startedAt >= timeoutMs) {
        reject(new Error('Could not connect to the friend request relay.'));
        return;
      }

      setTimeout(check, 100);
    };

    check();
  });
}
