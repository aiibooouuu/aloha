
import { randomUUID } from 'node:crypto';
import { sql } from '../database/client.js';

// Encrypted gesture stored by the server

export type PendingSend = {
    id: string;
    sender_id: string;
    recipient_id: string;
    ciphertext: string;
    nonce: string;
    counter: number;
    created_at: Date;
    expires_at: Date;
};

// Input required to send an encrypted gesture

export type SendGestureInput = {
    senderId: string;
    recipientId: string;
    ciphertext: string;
    nonce: string;
    counter: number;
};

// Send an encrypted gesture to an accepted friend

export const sendGesture = async (
    input: SendGestureInput,
): Promise<PendingSend> => {
    const {
        senderId,
        recipientId,
        ciphertext,
        nonce,
        counter,
    } = input;

    // Validate participants

    if (!senderId || !recipientId || senderId === recipientId) {
        throw new Error('Invalid send participants');
    }

    // Validate encrypted payload

    if (
        typeof ciphertext !== 'string' ||
        ciphertext.length === 0 ||
        ciphertext.length > 10000
    ) {
        throw new Error('Invalid send ciphertext');
    }

    // XChaCha20-Poly1305 uses a 24-byte nonce

    if (!/^[0-9a-fA-F]{48}$/.test(nonce)) {
        throw new Error('Invalid send nonce');
    }

    if (!Number.isSafeInteger(counter) || counter < 0) {
        throw new Error('Invalid send counter');
    }

    // Store only if the sender and recipient are accepted friends

    const sendId = randomUUID();

    const result = await sql`
        INSERT INTO pending_sends (
            id,
            sender_id,
            recipient_id,
            ciphertext,
            nonce,
            counter
        )
        SELECT
            ${sendId},
            ${senderId},
            ${recipientId},
            ${ciphertext},
            ${nonce},
            ${counter}
        WHERE EXISTS (
            SELECT 1
            FROM friendships
            WHERE (
                user_a = LEAST(${senderId}, ${recipientId})
                AND user_b = GREATEST(${senderId}, ${recipientId})
            )
        )
        RETURNING *
    `;

    if (result.length === 0) {
        throw new Error(
            'Gestures can only be sent to accepted friends',
        );
    }

    const row = result[0];

    return {
        ...row,
        counter: Number(row.counter),
    } as PendingSend;
};

// Retrieve all unexpired gestures for the recipient

export const getInbox = async (
    recipientId: string,
): Promise<PendingSend[]> => {
    const result = await sql`
        SELECT
            id,
            sender_id,
            recipient_id,
            ciphertext,
            nonce,
            counter,
            created_at,
            expires_at
        FROM pending_sends
        WHERE recipient_id = ${recipientId}
          AND expires_at > NOW()
        ORDER BY created_at ASC
    `;

    return result.map((row) => ({
        ...row,
        counter: Number(row.counter),
    })) as PendingSend[];
};

// Acknowledge and delete a delivered gesture

export const acknowledgeSend = async (
    sendId: string,
    recipientId: string,
): Promise<boolean> => {
    const result = await sql`
        DELETE FROM pending_sends
        WHERE id = ${sendId}
          AND recipient_id = ${recipientId}
        RETURNING id
    `;

    return result.length > 0;
};

// Remove expired gestures from the database

export const deleteExpiredSends = async (): Promise<number> => {
    const result = await sql`
        DELETE FROM pending_sends
        WHERE expires_at <= NOW()
        RETURNING id
    `;

    return result.length;
};
