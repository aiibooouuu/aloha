
import {
  verify as verifySignature,
  createPublicKey as createEd25519PublicKey,
} from 'node:crypto';

import { getRecoveryPublicKey } from '../auth/recovery-key.js';
import {
  consumeRecoveryChallenge,
} from './challenge.js';

export type VerifyRecoveryInput = {
  userId: string;
  challenge: string;
  signature: string;
};

const isValidHex = (
  value: string,
  length: number
): boolean => {
  return new RegExp(`^[0-9a-fA-F]{${length}}$`).test(value);
};

// Convert a raw Ed25519 public key into Node.js format.
const createPublicKey = (publicKeyHex: string) => {
  const prefix = Buffer.from(
    '302a300506032b6570032100',
    'hex'
  );

  const key = Buffer.from(publicKeyHex, 'hex');

  return createEd25519PublicKey({
    key: Buffer.concat([prefix, key]),
    format: 'der',
    type: 'spki',
  });
};

// Verify recovery proof using the registered recovery public key.
export const verifyRecoveryChallenge = async (
  input: VerifyRecoveryInput
): Promise<boolean> => {
  const { userId, challenge, signature } = input;

  // Validate input formats.
  if (
    typeof userId !== 'string' ||
    userId.length === 0 ||
    !isValidHex(challenge, 64) ||
    !isValidHex(signature, 128)
  ) {
    return false;
  }

  try {
    // Retrieve the trusted recovery public key from Neon.
    const recoveryPublicKey = await getRecoveryPublicKey(userId);

    if (!recoveryPublicKey) {
      return false;
    }

    const publicKey = createPublicKey(recoveryPublicKey);

    // Verify the signature against the original challenge bytes.
    const isVerified = verifySignature(
      null,
      Buffer.from(challenge, 'hex'),
      publicKey,
      Buffer.from(signature, 'hex')
    );

    if (!isVerified) {
      return false;
    }

    // Consume only after successful signature verification.
    return await consumeRecoveryChallenge(userId, challenge);
  } catch {
    return false;
  }
};
