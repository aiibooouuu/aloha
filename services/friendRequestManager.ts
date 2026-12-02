/**
 * Aloha Friend Request Manager
 *
 * Coordinates friend-request creation, local persistence,
 * and network delivery.
 *
 * There is no session handshake any more. Accepting a request
 * just stores the friend (with their identity public key).
 * The pair key used for presence and sends is derived on demand
 * from the two identity keys.
 *
 * UI remains outside this module.
 * Transport remains inside friendRequestTransport.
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
removeFriend,
removeFriendRequest,
} from '@/storage/friends';

import { createFriendRequest } from '@/services/friendRequestService';
import { AlohaFriendRequestTransport } from '@/services/friendRequestTransport';
import { getDeviceIdentity } from '@/storage/identity';
import { NETWORK_CONFIG } from '@/constants/network';
import { getUserProfile } from '@/storage/profile';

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

export async function initializeFriendRequestManager(
onRequest?: (request: FriendRequest) => void | Promise<void>,
onRequestAccepted?: (
    acceptance: FriendRequestAccepted,
) => void | Promise<void>,
onFriendRemoved?: (removal: FriendRemoved) => void | Promise<void>,
): Promise<void> {
const identity = await getDeviceIdentity();

if (!identity) {
    throw new Error('Device identity has not been initialized.');
}

if (onRequest !== undefined) {
    requestCallbacks.add(onRequest);
}

if (onRequestAccepted !== undefined) {
    requestAcceptedCallbacks.add(onRequestAccepted);
}

if (onFriendRemoved !== undefined) {
    friendRemovedCallbacks.add(onFriendRemoved);
}

if (transport && initializedPeerId === identity.peerId) {
    return;
}

if (transport) {
    transport.disconnect();
    transport = null;
}

transport = new AlohaFriendRequestTransport({
    url: NETWORK_CONFIG.relayUrl,
    peerId: identity.peerId,

    onRequest: async (request) => {
    try {
        await addFriendRequest(request);
        await runCallbacks(requestCallbacks, request, 'Friend request');
    } catch (error) {
        console.error(
        '[Aloha] Failed to process incoming friend request:',
        error,
        );
    }
    },

    onRequestAccepted: async (acceptance) => {
    await handleFriendRequestAccepted(acceptance);
    await runCallbacks(
        requestAcceptedCallbacks,
        acceptance,
        'Friend acceptance',
    );
    },

    onFriendRemoved: async (removal) => {
    await handleFriendRemoved(removal);
    await runCallbacks(friendRemovedCallbacks, removal, 'Friend removal');
    },
});

initializedPeerId = identity.peerId;
transport.connect();
}

export async function sendFriendRequest(
invite: FriendInvite,
): Promise<FriendRequest> {
const identity = await getDeviceIdentity();

if (!identity) {
    throw new Error('Device identity has not been initialized.');
}

await initializeFriendRequestManager();
await waitForTransportConnection();

if (!transport) {
    throw new Error('Friend request transport is unavailable.');
}

const request = await createFriendRequest(invite);

await addFriendRequest(request);
transport.sendFriendRequest(request, invite.peerId);

return request;
}

export async function acceptFriendRequest(
request: FriendRequest,
): Promise<Friend> {
const identity = await getDeviceIdentity();

if (!identity) {
    throw new Error('Device identity has not been initialized.');
}

if (request.direction !== 'incoming') {
    throw new Error('Only incoming friend requests can be accepted.');
}

if (request.peerId === identity.peerId) {
    throw new Error('Cannot accept a friend request from yourself.');
}

const profile = await getUserProfile();

await initializeFriendRequestManager();
await waitForTransportConnection();

if (!transport) {
    throw new Error('Friend request transport is unavailable.');
}

const now = new Date().toISOString();

const friend: Friend = {
    id: request.peerId,
    name: request.name,
    avatarUri: request.avatarUri,
    avatarSeed: request.avatarSeed ?? request.name,
    peerId: request.peerId,
    identityPublicKey: request.identityPublicKey,
    status: 'offline',
    activity: 'New friend',
    lastSeenAt: null,
    connectionState: 'connected',
    safetyNumber: null,
    safetyNumberVerified: false,
    addedAt: now,
    updatedAt: now,
};

await addFriend(friend);

const acceptance: FriendRequestAccepted = {
    requestId: request.id,
    accepterPeerId: identity.peerId,
    accepterName: profile?.name ?? 'Aloha',
    accepterAvatarUri: null,
    accepterAvatarSeed: profile?.avatarSeed ?? profile?.name ?? 'Aloha',
    accepterIdentityPublicKey: identity.publicKey,
    acceptedAt: now,
};

transport.sendFriendRequestAccepted(acceptance, request.peerId);

return friend;
}

export async function removeFriendConnection(friend: Friend): Promise<void> {
const identity = await getDeviceIdentity();

if (!identity) {
    throw new Error('Device identity has not been initialized.');
}

if (friend.peerId === identity.peerId) {
    throw new Error('Cannot remove yourself as a friend.');
}

await initializeFriendRequestManager();
await waitForTransportConnection();

if (!transport) {
    throw new Error('Friend request transport is unavailable.');
}

await removeFriend(friend.id);

const removal: FriendRemoved = {
    peerId: identity.peerId,
    removedAt: new Date().toISOString(),
};

transport.sendFriendRemoved(removal, friend.peerId);
}

async function handleFriendRequestAccepted(
acceptance: FriendRequestAccepted,
): Promise<void> {
await addFriend({
    id: acceptance.accepterPeerId,
    name: acceptance.accepterName,
    avatarUri: acceptance.accepterAvatarUri,
    avatarSeed: acceptance.accepterAvatarSeed ?? acceptance.accepterName,
    peerId: acceptance.accepterPeerId,
    identityPublicKey: acceptance.accepterIdentityPublicKey,
    status: 'offline',
    activity: 'New friend',
    lastSeenAt: null,
    connectionState: 'connected',
    safetyNumber: null,
    safetyNumberVerified: false,
    addedAt: acceptance.acceptedAt,
    updatedAt: acceptance.acceptedAt,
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