
/**
 * Aloha Pair Key
 *
 * Derives a shared encryption key between two friends.
 *
 * Uses:
 * - X25519 for key agreement
 * - HKDF-SHA256 for key derivation
 *
 * Both participants independently derive the same pair key.
 */

import { x25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';

const PAIR_KEY_CONTEXT =
'aloha-presence-pair-key-v1';

const KEY_LENGTH = 32;

const EMPTY_SALT = new Uint8Array(32);

export function derivePairKey(
localPrivateKey: string,
peerPublicKey: string,
): string {
const privateKey = hexToBytes(localPrivateKey);
const publicKey = hexToBytes(peerPublicKey);

if (privateKey.length !== 32) {
    throw new Error('Invalid X25519 private key.');
}

if (publicKey.length !== 32) {
    throw new Error('Invalid X25519 public key.');
}

const localPublicKey =
    x25519.getPublicKey(privateKey);

const sharedSecret =
    x25519.getSharedSecret(
    privateKey,
    publicKey,
    );

const orderedPublicKeys = [
    bytesToHex(localPublicKey),
    bytesToHex(publicKey),
].sort();

const context = new TextEncoder().encode(
    `${PAIR_KEY_CONTEXT}|${orderedPublicKeys[0]}|${orderedPublicKeys[1]}`,
);

const pairKey = hkdf(
    sha256,
    sharedSecret,
    EMPTY_SALT,
    context,
    KEY_LENGTH,
);

return bytesToHex(pairKey);
}

function hexToBytes(value: string): Uint8Array {
if (
    !/^[0-9a-f]+$/i.test(value) ||
    value.length % 2 !== 0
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
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('');
}
