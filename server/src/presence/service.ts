
import { sql } from '../database/client.js';

// Encrypted presence record returned by the database

export type EncryptedPresence = {
    owner_id: string;
    viewer_id: string;
    ciphertext: string;
    nonce: string;
    counter: number;
    expires_at: Date;
    updated_at: Date;
};

// Input required to publish presence

export type PublishPresenceInput = {
    ownerId: string;
    viewerId: string;
    ciphertext: string;
    nonce: string;
    counter: number;
    expiresAt: Date;
};

// Check whether two users are accepted friends

const areFriends = async (
    userA: string,
    userB: string,
): Promise<boolean> => {
    const result = await sql`
        SELECT 1
        FROM friendships
        WHERE (
            user_a = ${userA}
            AND user_b = ${userB}
        )
        OR (
            user_a = ${userB}
            AND user_b = ${userA}
        )
        LIMIT 1
    `;

    return result.length > 0;
};

// Publish encrypted presence to one accepted friend

export const publishPresence = async (
    input: PublishPresenceInput,
): Promise<EncryptedPresence> => {
    const {
        ownerId,
        viewerId,
        ciphertext,
        nonce,
        counter,
        expiresAt,
    } = input;

    // Validate user IDs

    if (!ownerId || !viewerId || ownerId === viewerId) {
        throw new Error('Invalid presence participants');
    }

    // Validate encrypted payload

    if (
        typeof ciphertext !== 'string' ||
        ciphertext.length === 0 ||
        ciphertext.length > 10000
    ) {
        throw new Error('Invalid presence ciphertext');
    }

    // A 24-byte XChaCha20-Poly1305 nonce is 48 hexadecimal characters

    if (!/^[0-9a-fA-F]{48}$/.test(nonce)) {
        throw new Error('Invalid presence nonce');
    }

    // Validate replay-protection counter

    if (!Number.isSafeInteger(counter) || counter < 0) {
        throw new Error('Invalid presence counter');
    }

    // Validate expiry

    if (
        !(expiresAt instanceof Date) ||
        Number.isNaN(expiresAt.getTime()) ||
        expiresAt.getTime() <= Date.now()
    ) {
        throw new Error('Presence expiry must be in the future');
    }

    // Only accepted friends can exchange presence

    const friendshipExists = await areFriends(ownerId, viewerId);

    if (!friendshipExists) {
        throw new Error('Presence can only be shared with accepted friends');
    }

    // Insert or update presence.
    // The counter must always increase for an existing owner/viewer pair.
    // PostgreSQL performs this check atomically.

    const result = await sql`
        INSERT INTO presence (
            owner_id,
            viewer_id,
            ciphertext,
            nonce,
            counter,
            expires_at,
            updated_at
        )
        VALUES (
            ${ownerId},
            ${viewerId},
            ${ciphertext},
            ${nonce},
            ${counter},
            ${expiresAt},
            NOW()
        )
        ON CONFLICT (owner_id, viewer_id)
        DO UPDATE SET
            ciphertext = EXCLUDED.ciphertext,
            nonce = EXCLUDED.nonce,
            counter = EXCLUDED.counter,
            expires_at = EXCLUDED.expires_at,
            updated_at = NOW()
        WHERE presence.counter < EXCLUDED.counter
        RETURNING *
    `;

    if (result.length === 0) {
        throw new Error('Stale presence update or counter already used');
    }

    return result[0] as EncryptedPresence;
};

// Retrieve one friend's active encrypted presence

export const getFriendPresence = async (
    viewerId: string,
    ownerId: string,
): Promise<EncryptedPresence | null> => {
    if (!viewerId || !ownerId || viewerId === ownerId) {
        throw new Error('Invalid presence participants');
    }

    const friendshipExists = await areFriends(viewerId, ownerId);

    if (!friendshipExists) {
        throw new Error('Presence can only be viewed by accepted friends');
    }

    const result = await sql`
        SELECT
            owner_id,
            viewer_id,
            ciphertext,
            nonce,
            counter,
            expires_at,
            updated_at
        FROM presence
        WHERE owner_id = ${ownerId}
        AND viewer_id = ${viewerId}
        AND expires_at > NOW()
        LIMIT 1
    `;

    if (result.length === 0) {
        return null;
    }

    return result[0] as EncryptedPresence;
};

// Retrieve active presence from all accepted friends

export const getFriendsPresence = async (
    viewerId: string,
): Promise<EncryptedPresence[]> => {
    const result = await sql`
        SELECT
            presence.owner_id,
            presence.viewer_id,
            presence.ciphertext,
            presence.nonce,
            presence.counter,
            presence.expires_at,
            presence.updated_at
        FROM presence
        INNER JOIN friendships
            ON (
                friendships.user_a = presence.owner_id
                AND friendships.user_b = presence.viewer_id
            )
            OR (
                friendships.user_b = presence.owner_id
                AND friendships.user_a = presence.viewer_id
            )
        WHERE presence.viewer_id = ${viewerId}
        AND presence.expires_at > NOW()
        ORDER BY presence.updated_at DESC
    `;

    return result as EncryptedPresence[];
};

// Delete expired presence records

export const deleteExpiredPresence = async (): Promise<number> => {
    const result = await sql`
        DELETE FROM presence
        WHERE expires_at <= NOW()
        RETURNING owner_id
    `;

    return result.length;
};
