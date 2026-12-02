
import { randomBytes, createHash } from 'node:crypto';
import { sql } from '../database/client.js';

const RECOVERY_TOKEN_BYTES = 32;
const RECOVERY_SESSION_DURATION_MINUTES = 10;

export type RecoverySession = {
  token: string;
  expiresAt: Date;
};

export type ValidRecoverySession = {
  userId: string;
  expiresAt: Date;
};

const hashToken = (token: string): string => {
  return createHash('sha256')
    .update(token)
    .digest('hex');
};

// Create a short-lived restricted recovery session.
export const createRecoverySession = async (
  userId: string
): Promise<RecoverySession> => {
  const token = randomBytes(RECOVERY_TOKEN_BYTES)
    .toString('base64url');

  const tokenHash = hashToken(token);

  const result = await sql`
    INSERT INTO recovery_sessions (
      token_hash,
      user_id,
      expires_at
    )
    VALUES (
      ${tokenHash},
      ${userId},
      NOW() + (${RECOVERY_SESSION_DURATION_MINUTES} * INTERVAL '1 minute')
    )
    RETURNING expires_at
  `;

  return {
    token,
    expiresAt: new Date(result[0].expires_at),
  };
};

// Validate a restricted recovery session.
export const validateRecoverySession = async (
  token: string
): Promise<ValidRecoverySession | null> => {
  if (
    typeof token !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(token)
  ) {
    return null;
  }

  const tokenHash = hashToken(token);

  const result = await sql`
    SELECT user_id, expires_at
    FROM recovery_sessions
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

// Revoke a recovery session.
export const revokeRecoverySession = async (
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
    UPDATE recovery_sessions
    SET revoked_at = NOW()
    WHERE token_hash = ${tokenHash}
      AND revoked_at IS NULL
    RETURNING token_hash
  `;

  return result.length > 0;
};
