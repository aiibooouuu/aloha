/**
 * Aloha Key Derivation
 *
 * Converts the raw ECDH shared secret into a fixed-length
 * symmetric key suitable for the future message-encryption layer.
 *
 * This module uses HKDF-SHA256 (RFC 5869).
 *
 * This file does NOT encrypt or decrypt messages.
 */

import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';

const DERIVED_KEY_LENGTH = 32;

const KEY_DERIVATION_CONTEXT =
'aloha-p2p-message-key-v1';

export function deriveMessageKey(
sharedSecret: string,
salt?: string,
): string {
const sharedSecretBytes =
    hexToBytes(sharedSecret);

if (sharedSecretBytes.length !== 32) {
    throw new Error(
    'Invalid shared secret.',
    );
}

const saltBytes = salt
    ? hexToBytes(salt)
    : new Uint8Array(32);

const info =
    new TextEncoder().encode(
    KEY_DERIVATION_CONTEXT,
    );

const derivedKey = hkdf(
    sha256,
    sharedSecretBytes,
    saltBytes,
    info,
    DERIVED_KEY_LENGTH,
);

return bytesToHex(derivedKey);
}

function hexToBytes(
value: string,
): Uint8Array {
if (
    value.length === 0 ||
    value.length % 2 !== 0 ||
    !/^[0-9a-f]+$/i.test(value)
) {
    throw new Error(
    'Invalid hexadecimal value.',
    );
}

const bytes =
    new Uint8Array(
    value.length / 2,
    );

for (
    let index = 0;
    index < bytes.length;
    index += 1
) {
    bytes[index] =
    Number.parseInt(
        value.slice(
        index * 2,
        index * 2 + 2,
        ),
        16,
    );
}

return bytes;
}

function bytesToHex(
bytes: Uint8Array,
): string {
return Array.from(bytes)
    .map((value) =>
    value
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
}