import { verify as verifySignature, createPublicKey as createEd25519PublicKey } from 'node:crypto';
import { getChallenge, consumeChallenge } from './challenge.js';

export type VerifyAuthInput = {
  deviceId: string;
  challenge: string;
  signature: string;
  ed25519PublicKey: string;
};

const isValidHex = (value: string, length: number): boolean => {
  return new RegExp(`^[0-9a-fA-F]{${length}}$`).test(value);
};

// Convert a raw Ed25519 public key into Node.js format
const createPublicKey = (publicKeyHex: string) => {
  const prefix = Buffer.from('302a300506032b6570032100', 'hex');
  const key = Buffer.from(publicKeyHex, 'hex');

  return createEd25519PublicKey({
    key: Buffer.concat([prefix, key]),
    format: 'der',
    type: 'spki',
  });
};

export const verifyAuthChallenge = (
  input: VerifyAuthInput
): boolean => {
  const {
    deviceId,
    challenge,
    signature,
    ed25519PublicKey,
  } = input;

  // Validate input formats
  if (
    !deviceId ||
    !isValidHex(challenge, 64) ||
    !isValidHex(signature, 128) ||
    !isValidHex(ed25519PublicKey, 64)
  ) {
    return false;
  }

  // Check challenge ownership and expiry
  const stored = getChallenge(challenge, deviceId);

  if (!stored) {
    return false;
  }

  try {
    const publicKey = createPublicKey(ed25519PublicKey);

    const isValid = verifySignature(
      null,
      Buffer.from(challenge, 'hex'),
      publicKey,
      Buffer.from(signature, 'hex')
    );

    if (!isValid) {
      return false;
    }

    // A successful challenge can only be used once
    consumeChallenge(challenge);

    return true;
  } catch {
    return false;
  }
};
