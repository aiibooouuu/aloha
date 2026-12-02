/**
 * Aloha Friend Connection Manager
 *
 * Manages the cryptographic connection between the local device
 * and a persisted Aloha friend.
 *
 * Responsibilities:
 * - Load the local device identity
 * - Build a FriendConnection from a stored Friend
 * - Cache active connections in memory
 * - Reuse existing connections during the current session
 * - Remove connections when a friend is disconnected
 *
 * Persistent friend data remains in storage/friends.ts.
 * Cryptographic session material remains memory-only.
 */

import type {
Friend,
} from '@/types/friends';

import {
getDeviceIdentity,
} from '@/storage/identity';

import {
getFriend,
} from '@/storage/friends';

import {
createFriendConnection,
type FriendConnection,
} from '@/services/friendConnection';

const activeConnections =
new Map<string, FriendConnection>();

/**
 * Create or reuse a cryptographic connection
 * for a persisted friend.
 */
export async function getFriendConnection(
friend: Friend,
): Promise<FriendConnection> {
const existingConnection =
    activeConnections.get(friend.peerId);

if (existingConnection) {
    return existingConnection;
}

const localIdentity =
    await getDeviceIdentity();

if (!localIdentity) {
    throw new Error(
    'Device identity has not been initialized.',
    );
}

if (!friend.peerId) {
    throw new Error(
    'Friend is missing a peer ID.',
    );
}

if (!friend.identityPublicKey) {
    throw new Error(
    'Friend is missing an identity public key.',
    );
}

if (
    friend.connectionState === 'blocked'
) {
    throw new Error(
    'Cannot create a connection to a blocked friend.',
    );
}

const connection =
    createFriendConnection(
    localIdentity,
    friend.peerId,
    friend.identityPublicKey,
    );

activeConnections.set(
    friend.peerId,
    connection,
);

return connection;
}

/**
 * Load a persisted friend and create/reuse
 * its cryptographic connection.
 */
export async function getFriendConnectionByPeerId(
peerId: string,
): Promise<FriendConnection> {
if (!peerId) {
    throw new Error(
    'Peer ID is required.',
    );
}

const existingConnection =
    activeConnections.get(peerId);

if (existingConnection) {
    return existingConnection;
}

const friend =
    await getFriendByPeerId(peerId);

if (!friend) {
    throw new Error(
    'Friend was not found.',
    );
}

return getFriendConnection(friend);
}

/**
 * Look up a persisted friend by peer ID.
 */
async function getFriendByPeerId(
peerId: string,
): Promise<Friend | null> {
const friendsState =
    await import('@/storage/friends')
    .then((module) =>
        module.getFriendsState(),
    );

return (
    friendsState.friends.find(
    (friend) =>
        friend.peerId === peerId,
    ) ?? null
);
}

/**
 * Check whether a cryptographic connection
 * currently exists in memory.
 */
export function hasFriendConnection(
peerId: string,
): boolean {
return activeConnections.has(peerId);
}

/**
 * Get an existing connection without
 * creating a new one.
 */
export function getActiveFriendConnection(
peerId: string,
): FriendConnection | null {
return (
    activeConnections.get(peerId) ??
    null
);
}

/**
 * Remove a friend's active cryptographic
 * connection from memory.
 */
export function removeFriendConnection(
peerId: string,
): void {
activeConnections.delete(peerId);
}

/**
 * Remove all active cryptographic connections.
 *
 * Useful when logging out, resetting identity,
 * or intentionally clearing the in-memory session.
 */
export function clearFriendConnections(): void {
activeConnections.clear();
}