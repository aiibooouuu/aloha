/**
 * Aloha Friend Connection
 *
 * Coordinates the cryptographic setup for a friend connection.
 *
 * This service combines:
 * - the local device identity
 * - the friend's public identity key
 * - ECDH shared-secret generation
 * - HKDF message-key derivation
 * - safety-number generation
 *
 * This module does NOT implement:
 * - networking
 * - peer discovery
 * - message transport
 * - message persistence
 * - UI
 *
 * The resulting connection information can later be used
 * by the encrypted messaging layer.
 */

import {
deriveSharedSecret,
} from '@/crypto/keyAgreement';

import {
deriveMessageKey,
} from '@/crypto/keyDerivation';

import {
createSafetyNumber,
} from '@/crypto/safetyNumber';

import type {
DeviceIdentity,
} from '@/storage/identity';

export type FriendConnection = {
peerId: string;
peerPublicKey: string;
sharedSecret: string;
messageKey: string;
safetyNumber: string;
};

export function createFriendConnection(
localIdentity: DeviceIdentity,
peerId: string,
peerPublicKey: string,
): FriendConnection {
if (
    !peerId ||
    peerId.trim().length === 0
) {
    throw new Error(
    'Invalid peer ID.',
    );
}

if (
    !peerPublicKey ||
    peerPublicKey.trim().length === 0
) {
    throw new Error(
    'Invalid peer public key.',
    );
}

if (
    localIdentity.peerId === peerId
) {
    throw new Error(
    'Cannot create a connection with yourself.',
    );
}

const sharedSecret =
    deriveSharedSecret(
    localIdentity.privateKey,
    peerPublicKey,
    );

const messageKey =
    deriveMessageKey(
    sharedSecret,
    );

const safetyNumber =
    createSafetyNumber(
    localIdentity.publicKey,
    peerPublicKey,
    );

return {
    peerId,
    peerPublicKey,
    sharedSecret,
    messageKey,
    safetyNumber,
};
}