
import { randomBytes, createHash } from 'node:crypto';
import { sql } from '../database/client.js';

const CHALLENGE_BYTES = 32;

export type RecoveryChallenge = {
  challenge: string;
  expiresAt: string;
};

// Hash the challenge before storing it.
const hashChallenge = (challenge: string): string => {
  return createHash('sha256')
    .update(challenge, 'hex')
    .digest('hex');
};

// Generate and persist a recovery challenge.
export const createRecoveryChallenge = async (
  userId: string
): Promise<RecoveryChallenge> => {
  const challenge = randomBytes(CHALLENGE_BYTES).toString('hex');
  const challengeHash = hashChallenge(challenge);

  const result = await sql`
    INSERT INTO recovery_challenges (
      user_id,
      challenge_hash,
      expires_at
    )
    VALUES (
      ${userId},
      ${challengeHash},
      NOW() + INTERVAL '5 minutes'
    )
    RETURNING expires_at
  `;

  return {
    challenge,
    expiresAt: new Date(result[0].expires_at).toISOString(),
  };
};

// Atomically consume a valid, unused recovery challenge.
// Call this only after its Ed25519 signature is verified.
export const consumeRecoveryChallenge = async (
  userId: string,
  challenge: string
): Promise<boolean> => {
  if (
    typeof challenge !== 'string' ||
    !/^[0-9a-fA-F]{64}$/.test(challenge)
  ) {
    return false;
  }

  const challengeHash = hashChallenge(challenge);

  const result = await sql`
    UPDATE recovery_challenges
    SET consumed_at = NOW()
    WHERE user_id = ${userId}
      AND challenge_hash = ${challengeHash}
      AND expires_at > NOW()
      AND consumed_at IS NULL
    RETURNING id
  `;

  return result.length > 0;
};
