/**
 * Aloha Key Agreement
 *
 * Performs Elliptic Curve Diffie-Hellman (ECDH) using
 * the secp256k1 identity keys used by Aloha.
 *
 * This module does NOT encrypt messages.
 * It only derives the raw shared secret between two peers.
 *
 * The shared secret must be passed through a KDF before
 * being used as a symmetric encryption key.
 */

import { secp256k1 } from '@noble/curves/secp256k1.js';

export function deriveSharedSecret(
privateKey: string,
peerPublicKey: string,
): string {
const privateKeyBytes =
    hexToBytes(privateKey);

const peerPublicKeyBytes =
    hexToBytes(peerPublicKey);

if (
    privateKeyBytes.length !== 32
) {
    throw new Error(
    'Invalid private key.',
    );
}

if (
    peerPublicKeyBytes.length !== 33
) {
    throw new Error(
    'Invalid compressed public key.',
    );
}

if (
    !secp256k1.utils.isValidSecretKey(
    privateKeyBytes,
    )
) {
    throw new Error(
    'Invalid private key.',
    );
}

if (
    !secp256k1.utils.isValidPublicKey(
    peerPublicKeyBytes,
    true,
    )
) {
    throw new Error(
    'Invalid peer public key.',
    );
}

const sharedSecret =
    secp256k1.getSharedSecret(
    privateKeyBytes,
    peerPublicKeyBytes,
    true,
    );

/*
* secp256k1 ECDH returns a compressed point
* containing a parity byte followed by the X coordinate.
*
* The parity byte is not part of the raw secret material
* we want to feed into the KDF.
*/
return bytesToHex(
    sharedSecret.slice(1),
);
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