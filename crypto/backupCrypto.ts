
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';

import { getRandomBytes } from './random';

export type EncryptedBackup = {
ciphertext: string;
nonce: string;
};

const KEY_LENGTH = 32;
const NONCE_LENGTH = 24;
const TAG_LENGTH = 16;

function bytesToHex(bytes: Uint8Array): string {
return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(value: string): Uint8Array {
if (
    typeof value !== 'string' ||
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

function validateEncryptionKey(
encryptionKey: string,
): Uint8Array {
const key = hexToBytes(encryptionKey);

if (key.length !== KEY_LENGTH) {
    throw new Error('Backup encryption key must be 32 bytes.');
}

return key;
}

/**
 * Encrypts a backup payload using XChaCha20-Poly1305.
 *
 * A fresh 24-byte nonce is generated for every encryption.
 * The ciphertext includes the 16-byte authentication tag.
 */
export function encryptBackup(
plaintext: string,
encryptionKey: string,
): EncryptedBackup {
if (typeof plaintext !== 'string' || plaintext.length === 0) {
    throw new Error('Backup plaintext cannot be empty.');
}

const key = validateEncryptionKey(encryptionKey);
const nonce = getRandomBytes(NONCE_LENGTH);

try {
    const cipher = xchacha20poly1305(key, nonce);

    const ciphertext = cipher.encrypt(
    new TextEncoder().encode(plaintext),
    );

    return {
    ciphertext: bytesToHex(ciphertext),
    nonce: bytesToHex(nonce),
    };
} finally {
    key.fill(0);
}
}

/**
 * Decrypts a backup payload using XChaCha20-Poly1305.
 *
 * Authentication failure throws an error.
 * The original plaintext is returned only after
 * successful authentication.
 */
export function decryptBackup(
ciphertext: string,
nonce: string,
encryptionKey: string,
): string {
const key = validateEncryptionKey(encryptionKey);
const nonceBytes = hexToBytes(nonce);
const ciphertextBytes = hexToBytes(ciphertext);

if (nonceBytes.length !== NONCE_LENGTH) {
    key.fill(0);
    throw new Error('Backup nonce must be 24 bytes.');
}

if (ciphertextBytes.length <= TAG_LENGTH) {
    key.fill(0);
    throw new Error('Backup ciphertext is invalid or incomplete.');
}

try {
    const cipher = xchacha20poly1305(key, nonceBytes);

    const plaintext = cipher.decrypt(ciphertextBytes);

    return new TextDecoder().decode(plaintext);
} finally {
    key.fill(0);
}
}
