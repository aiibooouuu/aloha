
import { randomUUID } from 'node:crypto';
import { sql } from '../database/client.js';

// Database record types

export type FriendRequest = {
    id: string;
    sender_id: string;
    recipient_id: string;
    status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
    created_at: Date;
    updated_at: Date;
};

export type Friend = {
    id: string;
    display_name: string;
    blobtar_seed: string;
};

// Send a friend request

export const sendFriendRequest = async (
    senderId: string,
    recipientId: string,
): Promise<FriendRequest> => {
    if (senderId === recipientId) {
        throw new Error('You cannot send a friend request to yourself');
    }

    const recipient = await sql`
        SELECT id
        FROM users
        WHERE id = ${recipientId}
        LIMIT 1
    `;

    if (recipient.length === 0) {
        throw new Error('User not found');
    }

    const existingFriendship = await sql`
        SELECT 1
        FROM friendships
        WHERE (user_a = ${senderId} AND user_b = ${recipientId})
           OR (user_a = ${recipientId} AND user_b = ${senderId})
        LIMIT 1
    `;

    if (existingFriendship.length > 0) {
        throw new Error('You are already friends');
    }

    // A single INSERT ... SELECT prevents creating a request
    // if a pending request already exists in either direction.

    const requestId = randomUUID();

    const result = await sql`
        INSERT INTO friend_requests (
            id,
            sender_id,
            recipient_id,
            status
        )
        SELECT
            ${requestId},
            ${senderId},
            ${recipientId},
            'pending'
        WHERE NOT EXISTS (
            SELECT 1
            FROM friend_requests
            WHERE status = 'pending'
              AND (
                  (sender_id = ${senderId} AND recipient_id = ${recipientId})
                  OR
                  (sender_id = ${recipientId} AND recipient_id = ${senderId})
              )
        )
        RETURNING *
    `;

    if (result.length === 0) {
        throw new Error('A pending friend request already exists');
    }

    return result[0] as FriendRequest;
};

// Get incoming friend requests

export const getIncomingRequests = async (
    userId: string,
): Promise<FriendRequest[]> => {
    const result = await sql`
        SELECT *
        FROM friend_requests
        WHERE recipient_id = ${userId}
          AND status = 'pending'
        ORDER BY created_at DESC
    `;

    return result as FriendRequest[];
};

// Get outgoing friend requests

export const getOutgoingRequests = async (
    userId: string,
): Promise<FriendRequest[]> => {
    const result = await sql`
        SELECT *
        FROM friend_requests
        WHERE sender_id = ${userId}
          AND status = 'pending'
        ORDER BY created_at DESC
    `;

    return result as FriendRequest[];
};

// Accept a friend request and create the friendship atomically

export const acceptFriendRequest = async (
    requestId: string,
    userId: string,
): Promise<boolean> => {
    const result = await sql`
        WITH accepted_request AS (
            UPDATE friend_requests
            SET
                status = 'accepted',
                updated_at = NOW()
            WHERE id = ${requestId}
              AND recipient_id = ${userId}
              AND status = 'pending'
            RETURNING sender_id, recipient_id
        )
        INSERT INTO friendships (user_a, user_b)
        SELECT
            LEAST(sender_id, recipient_id),
            GREATEST(sender_id, recipient_id)
        FROM accepted_request
        ON CONFLICT DO NOTHING
        RETURNING user_a
    `;

    return result.length > 0;
};

// Reject an incoming friend request

export const rejectFriendRequest = async (
    requestId: string,
    userId: string,
): Promise<boolean> => {
    const result = await sql`
        UPDATE friend_requests
        SET
            status = 'rejected',
            updated_at = NOW()
        WHERE id = ${requestId}
          AND recipient_id = ${userId}
          AND status = 'pending'
        RETURNING id
    `;

    return result.length > 0;
};

// Cancel an outgoing friend request

export const cancelFriendRequest = async (
    requestId: string,
    userId: string,
): Promise<boolean> => {
    const result = await sql`
        UPDATE friend_requests
        SET
            status = 'cancelled',
            updated_at = NOW()
        WHERE id = ${requestId}
          AND sender_id = ${userId}
          AND status = 'pending'
        RETURNING id
    `;

    return result.length > 0;
};

// Get the current user's friends

export const getFriends = async (
    userId: string,
): Promise<Friend[]> => {
    const result = await sql`
        SELECT
            users.id,
            users.display_name,
            users.blobtar_seed
        FROM friendships
        JOIN users
            ON users.id = CASE
                WHEN friendships.user_a = ${userId}
                THEN friendships.user_b
                ELSE friendships.user_a
            END
        WHERE friendships.user_a = ${userId}
           OR friendships.user_b = ${userId}
        ORDER BY users.display_name ASC
    `;

    return result as Friend[];
};

// Remove an existing friendship

export const removeFriend = async (
    userId: string,
    friendId: string,
): Promise<boolean> => {
    if (userId === friendId) {
        return false;
    }

    const result = await sql`
        DELETE FROM friendships
        WHERE user_a = LEAST(${userId}, ${friendId})
          AND user_b = GREATEST(${userId}, ${friendId})
        RETURNING user_a
    `;

    return result.length > 0;
};



import {
    verify as verifySignature,
    createPublicKey,
} from 'node:crypto';

import { getIdentity } from '../auth/identity.js';

type SignedRequest = {
    payload: {
        version: number;
        requestId: string;
        senderDeviceId: string;
        recipientDeviceId: string;
        senderPeerId: string;
        senderLegacyPublicKey: string;
        recipientPeerId: string;
        senderName: string;
        x25519PublicKey: string;
        ed25519PublicKey: string;
        createdAt: string;
    };
    signature: string;
};

type SignedAcceptance = {
    payload: {
        version: number;
        requestId: string;
        requesterDeviceId: string;
        accepterDeviceId: string;
        requesterPeerId: string;
        accepterPeerId: string;
        accepterLegacyPublicKey: string;
        accepterName: string;
        x25519PublicKey: string;
        ed25519PublicKey: string;
        acceptedAt: string;
    };
    signature: string;
};

function isHex(value: unknown, length: number): value is string {
    return typeof value === 'string' &&
        new RegExp(`^[0-9a-fA-F]{${length}}$`).test(value);
}

function isDeviceId(value: unknown): value is string {
    return typeof value === 'string' &&
        /^aloha_[0-9a-fA-F]{32}$/.test(value);
}

function isLegacyIdentity(peerId: string, publicKey: string): boolean {
    return isHex(publicKey, 66) &&
        peerId === `peer_${publicKey.slice(0, 32)}`;
}

function verifyEd25519(
    payload: object,
    signature: string,
    publicKeyHex: string,
): boolean {
    try {
        if (!isHex(signature, 128) || !isHex(publicKeyHex, 64)) {
            return false;
        }

        const prefix = Buffer.from('302a300506032b6570032100', 'hex');
        const rawKey = Buffer.from(publicKeyHex, 'hex');

        const key = createPublicKey({
            key: Buffer.concat([prefix, rawKey]),
            format: 'der',
            type: 'spki',
        });

        return verifySignature(
            null,
            Buffer.from(JSON.stringify(payload), 'utf8'),
            key,
            Buffer.from(signature, 'hex'),
        );
    } catch {
        return false;
    }
}

function serializeRequestPayload(p: SignedRequest['payload']): object {
    return {
        version: p.version,
        requestId: p.requestId,
        senderDeviceId: p.senderDeviceId,
        recipientDeviceId: p.recipientDeviceId,
        senderPeerId: p.senderPeerId,
        senderLegacyPublicKey: p.senderLegacyPublicKey,
        recipientPeerId: p.recipientPeerId,
        senderName: p.senderName,
        x25519PublicKey: p.x25519PublicKey,
        ed25519PublicKey: p.ed25519PublicKey,
        createdAt: p.createdAt,
    };
}

function serializeAcceptancePayload(p: SignedAcceptance['payload']): object {
    return {
        version: p.version,
        requestId: p.requestId,
        requesterDeviceId: p.requesterDeviceId,
        accepterDeviceId: p.accepterDeviceId,
        requesterPeerId: p.requesterPeerId,
        accepterPeerId: p.accepterPeerId,
        accepterLegacyPublicKey: p.accepterLegacyPublicKey,
        accepterName: p.accepterName,
        x25519PublicKey: p.x25519PublicKey,
        ed25519PublicKey: p.ed25519PublicKey,
        acceptedAt: p.acceptedAt,
    };
}

export const syncAcceptedFriendship = async (
    authenticatedUserId: string,
    signedRequest: SignedRequest,
    signedAcceptance: SignedAcceptance,
): Promise<void> => {
    if (
        !signedRequest ||
        !signedAcceptance ||
        !signedRequest.payload ||
        !signedAcceptance.payload
    ) {
        throw new Error('Missing signed friendship proof');
    }

    const r = signedRequest.payload;
    const a = signedAcceptance.payload;

    if (
        r.version !== 3 ||
        a.version !== 3 ||
        !isHex(r.requestId, 32) ||
        r.requestId !== a.requestId ||
        !isDeviceId(r.senderDeviceId) ||
        !isDeviceId(r.recipientDeviceId) ||
        r.senderDeviceId === r.recipientDeviceId ||
        a.requesterDeviceId !== r.senderDeviceId ||
        a.accepterDeviceId !== r.recipientDeviceId ||
        a.requesterPeerId !== r.senderPeerId ||
        a.accepterPeerId !== r.recipientPeerId ||
        !isLegacyIdentity(r.senderPeerId, r.senderLegacyPublicKey) ||
        !isLegacyIdentity(a.accepterPeerId, a.accepterLegacyPublicKey) ||
        r.senderDeviceId !== `aloha_${r.ed25519PublicKey.slice(0, 32)}` ||
        a.accepterDeviceId !== `aloha_${a.ed25519PublicKey.slice(0, 32)}` ||
        !isHex(r.x25519PublicKey, 64) ||
        !isHex(r.ed25519PublicKey, 64) ||
        !isHex(a.x25519PublicKey, 64) ||
        !isHex(a.ed25519PublicKey, 64) ||
        typeof r.senderName !== 'string' ||
        !r.senderName.trim() ||
        typeof a.accepterName !== 'string' ||
        !a.accepterName.trim()
    ) {
        throw new Error('Invalid friendship proof');
    }

    const createdAt = Date.parse(r.createdAt);
    const acceptedAt = Date.parse(a.acceptedAt);

    if (
        !Number.isFinite(createdAt) ||
        !Number.isFinite(acceptedAt) ||
        acceptedAt < createdAt ||
        createdAt > Date.now() + 60_000 ||
        acceptedAt > Date.now() + 60_000
    ) {
        throw new Error('Invalid friendship timestamps');
    }

    if (
        authenticatedUserId !== r.senderDeviceId &&
        authenticatedUserId !== r.recipientDeviceId
    ) {
        throw new Error('Authenticated device is not part of this friendship');
    }

    const [requester, accepter] = await Promise.all([
        getIdentity(r.senderDeviceId),
        getIdentity(r.recipientDeviceId),
    ]);

    if (!requester || !accepter) {
        throw new Error('One or both devices are not registered');
    }

    // The public keys in the proof must match the server's registered identities.
    if (
        requester.ed25519_public_key.toLowerCase() !==
            r.ed25519PublicKey.toLowerCase() ||
        requester.x25519_public_key.toLowerCase() !==
            r.x25519PublicKey.toLowerCase() ||
        accepter.ed25519_public_key.toLowerCase() !==
            a.ed25519PublicKey.toLowerCase() ||
        accepter.x25519_public_key.toLowerCase() !==
            a.x25519PublicKey.toLowerCase()
    ) {
        throw new Error('Friendship identity does not match registered keys');
    }

    if (
        !verifyEd25519(
            serializeRequestPayload(r),
            signedRequest.signature,
            requester.ed25519_public_key,
        ) ||
        !verifyEd25519(
            serializeAcceptancePayload(a),
            signedAcceptance.signature,
            accepter.ed25519_public_key,
        )
    ) {
        throw new Error('Friendship signature verification failed');
    }

    // Both users must already exist. Insert the ordered pair idempotently.
    await sql`
        INSERT INTO friendships (user_a, user_b)
        VALUES (
            LEAST(${r.senderDeviceId}, ${r.recipientDeviceId}),
            GREATEST(${r.senderDeviceId}, ${r.recipientDeviceId})
        )
        ON CONFLICT DO NOTHING
    `;
};
