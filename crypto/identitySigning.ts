
/**
 * Aloha V3 Identity Signing
 *
 * Uses Ed25519 for identity authentication and verification.
 *
 * Supports:
 * - Signing UTF-8 application payloads.
 * - Signing raw authentication challenge bytes.
 * - Signing recovery challenges using an explicitly supplied key.
 * - Verifying Ed25519 signatures.
 */

import { ed25519 } from '@noble/curves/ed25519.js';

import { getEd25519PrivateKey } from '@/storage/secureIdentity';

export type SignedPayload = {
  payload: string;
  signature: string;
};

function hexToBytes(value: string): Uint8Array {
  if (
    value.length === 0 ||
    value.length % 2 !== 0 ||
    !/^[0-9a-f]+$/i.test(value)
  ) {
    throw new Error('Invalid hexadecimal value.');
  }

  const bytes = new Uint8Array(value.length / 2);

  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(
      value.slice(index * 2, index * 2 + 2),
      16,
    );
  }

  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function signBytes(
  message: Uint8Array,
  privateKey: string,
): string {
  const privateKeyBytes = hexToBytes(privateKey);

  if (privateKeyBytes.length !== 32) {
    throw new Error('Ed25519 private key must be 32 bytes.');
  }

  const signature = ed25519.sign(message, privateKeyBytes);

  return bytesToHex(signature);
}

/**
 * Signs a string using an explicitly supplied Ed25519 private key.
 */
export function signPayloadWithPrivateKey(
  payload: string,
  privateKey: string,
): string {
  if (!payload) {
    throw new Error('Cannot sign an empty payload.');
  }

  return signBytes(
    new TextEncoder().encode(payload),
    privateKey,
  );
}

/**
 * Signs a string using the current device's Ed25519 identity.
 */
export async function signIdentityPayload(
  payload: string,
): Promise<string> {
  const privateKey = await getEd25519PrivateKey();

  if (!privateKey) {
    throw new Error('V3 signing identity not found.');
  }

  return signPayloadWithPrivateKey(payload, privateKey);
}

/**
 * Signs a raw 32-byte challenge using the current device identity.
 */
export async function signAuthChallenge(
  challengeHex: string,
): Promise<string> {
  const privateKey = await getEd25519PrivateKey();

  if (!privateKey) {
    throw new Error('V3 signing identity not found.');
  }

  return signAuthChallengeWithPrivateKey(
    challengeHex,
    privateKey,
  );
}

/**
 * Signs a raw 32-byte challenge using an explicitly supplied key.
 *
 * Used during recovery because the original device identity
 * has not yet been restored to SecureStore.
 */
export function signAuthChallengeWithPrivateKey(
  challengeHex: string,
  privateKey: string,
): string {
  if (!/^[0-9a-f]{64}$/i.test(challengeHex)) {
    throw new Error('Invalid authentication challenge.');
  }

  return signBytes(
    hexToBytes(challengeHex),
    privateKey,
  );
}

/**
 * Verifies a signature using the sender's Ed25519 public key.
 */
export function verifyIdentitySignature(
  payload: string,
  signature: string,
  publicKey: string,
): boolean {
  try {
    if (!payload) {
      return false;
    }

    const signatureBytes = hexToBytes(signature);
    const publicKeyBytes = hexToBytes(publicKey);

    if (
      signatureBytes.length !== 64 ||
      publicKeyBytes.length !== 32
    ) {
      return false;
    }

    return ed25519.verify(
      signatureBytes,
      new TextEncoder().encode(payload),
      publicKeyBytes,
    );
  } catch {
    return false;
  }
}

/**
 * Creates a payload with its Ed25519 signature.
 */
export async function createSignedPayload(
  payload: string,
): Promise<SignedPayload> {
  const signature = await signIdentityPayload(payload);

  return {
    payload,
    signature,
  };
}
