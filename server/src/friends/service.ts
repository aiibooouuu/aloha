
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
