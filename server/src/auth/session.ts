
import { randomBytes, createHash } from 'node:crypto';
import { sql } from '../database/client.js';

const SESSION_TOKEN_BYTES = 32;
const SESSION_DURATION_DAYS = 30;

export type AuthSession = {
token: string;
expiresAt: Date;
};

export type ValidSession = {
userId: string;
expiresAt: Date;
};

// Hash the token before storing it
const hashToken = (token: string): string => {
return createHash('sha256')
    .update(token)
    .digest('hex');
};

// Create a new authenticated session
export const createSession = async (
userId: string
): Promise<AuthSession> => {
const token = randomBytes(SESSION_TOKEN_BYTES).toString('base64url');
const tokenHash = hashToken(token);

const result = await sql`
    INSERT INTO sessions (
    token_hash,
    user_id,
    expires_at
    )
    VALUES (
    ${tokenHash},
    ${userId},
    NOW() + (${SESSION_DURATION_DAYS} * INTERVAL '1 day')
    )
    RETURNING expires_at
`;

return {
    token,
    expiresAt: new Date(result[0].expires_at),
};
};

// Validate an existing session token
export const validateSession = async (
token: string
): Promise<ValidSession | null> => {
if (
    typeof token !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(token)
) {
    return null;
}

const tokenHash = hashToken(token);

const result = await sql`
    SELECT user_id, expires_at
    FROM sessions
    WHERE token_hash = ${tokenHash}
    AND expires_at > NOW()
    AND revoked_at IS NULL
    LIMIT 1
`;

if (result.length === 0) {
    return null;
}

return {
    userId: result[0].user_id,
    expiresAt: new Date(result[0].expires_at),
};
};

// Revoke an existing session
export const revokeSession = async (
token: string
): Promise<boolean> => {
if (
    typeof token !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(token)
) {
    return false;
}

const tokenHash = hashToken(token);

const result = await sql`
    UPDATE sessions
    SET revoked_at = NOW()
    WHERE token_hash = ${tokenHash}
    AND revoked_at IS NULL
    RETURNING token_hash
`;

return result.length > 0;
};
