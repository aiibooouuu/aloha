
/**
 * Aloha Presence Crypto
 *
 * Authenticated encryption for presence and sends.
 *
 * Uses XChaCha20-Poly1305 with:
 * - A 32-byte pair encryption key.
 * - A fresh 24-byte nonce for every payload.
 * - Counter-based Additional Authenticated Data (AAD).
 *
 * This module does NOT perform key exchange
 * or manage replay protection state.
 */

import {
xchacha20poly1305,
} from '@noble/ciphers/chacha.js';

import {
randomBytes,
hexToBytes,
bytesToHex,
utf8ToBytes,
bytesToUtf8,
} from '@noble/ciphers/utils.js';

export type EncryptedPayload = {
nonce: string;
ciphertext: string;
counter: number;
};

/**
 * Validates the encryption key and counter.
 */
function validateInputs(
keyHex: string,
counter: number,
): Uint8Array {
const key = hexToBytes(keyHex);

if (key.length !== 32) {
    throw new Error(
    'Encryption key must be 32 bytes.',
    );
}

if (
    !Number.isSafeInteger(counter) ||
    counter < 0
) {
    throw new Error(
    'Counter must be a non-negative safe integer.',
    );
}

return key;
}

/**
 * Converts the counter into authenticated data.
 */
function createAAD(counter: number): Uint8Array {
return utf8ToBytes(String(counter));
}

/**
 * Encrypts a presence or send payload.
 */
export function encryptPayload(
plaintext: string,
pairKey: string,
counter: number,
): EncryptedPayload {
if (!plaintext) {
    throw new Error(
    'Cannot encrypt an empty payload.',
    );
}

const key = validateInputs(pairKey, counter);

const nonce = randomBytes(24);

const aad = createAAD(counter);

const encrypted = xchacha20poly1305(
    key,
    nonce,
    aad,
).encrypt(
    utf8ToBytes(plaintext),
);

return {
    nonce: bytesToHex(nonce),
    ciphertext: bytesToHex(encrypted),
    counter,
};
}

/**
 * Decrypts and authenticates a presence or send payload.
 */
export function decryptPayload(
payload: EncryptedPayload,
pairKey: string,
): string {
const key = validateInputs(
    pairKey,
    payload.counter,
);

const nonce = hexToBytes(payload.nonce);
const ciphertext = hexToBytes(
    payload.ciphertext,
);

if (nonce.length !== 24) {
    throw new Error(
    'Invalid encryption nonce.',
    );
}

if (ciphertext.length <= 16) {
    throw new Error(
    'Invalid encrypted payload.',
    );
}

const aad = createAAD(payload.counter);

try {
    const decrypted = xchacha20poly1305(
    key,
    nonce,
    aad,
    ).decrypt(ciphertext);

    return bytesToUtf8(decrypted);
} catch {
    throw new Error(
    'Payload authentication failed.',
    );
}
}
