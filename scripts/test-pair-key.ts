
import { x25519 } from '@noble/curves/ed25519.js';
import {
  derivePairKey,
} from '../crypto/pairKey';
import {
  encryptPayload,
  decryptPayload,
  type EncryptedPayload,
} from '../crypto/presenceCrypto';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function expectFailure(
  name: string,
  callback: () => void,
) {
  try {
    callback();
    throw new Error(`${name}: unexpectedly succeeded.`);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('unexpectedly succeeded')
    ) {
      throw error;
    }

    console.log(`${name}: correctly rejected.`);
  }
}

// Generate two identities.
const alice = x25519.keygen();
const bob = x25519.keygen();

// Derive the same pair key on both devices.
const aliceKey = derivePairKey(
  toHex(alice.secretKey),
  toHex(bob.publicKey),
);

const bobKey = derivePairKey(
  toHex(bob.secretKey),
  toHex(alice.publicKey),
);

if (aliceKey !== bobKey) {
  throw new Error('Pair-key agreement failed.');
}

console.log('1. Pair-key agreement: passed.');

// Encrypt a presence payload.
const original = JSON.stringify({
  mood: 'happy',
  action: 'studying',
});

const encrypted = encryptPayload(
  original,
  aliceKey,
  1,
);

// Decrypt on Bob's device.
const decrypted = decryptPayload(encrypted, bobKey);

if (decrypted !== original) {
  throw new Error('Decrypted payload does not match.');
}

console.log('2. Encryption/decryption: passed.');

// Tamper with the counter.
const changedCounter: EncryptedPayload = {
  ...encrypted,
  counter: 2,
};

expectFailure('3. Counter tampering', () => {
  decryptPayload(changedCounter, bobKey);
});

// Tamper with the ciphertext.
const changedCiphertext: EncryptedPayload = {
  ...encrypted,
  ciphertext:
    (encrypted.ciphertext[0] === '0' ? '1' : '0') +
    encrypted.ciphertext.slice(1),
};

expectFailure('4. Ciphertext tampering', () => {
  decryptPayload(changedCiphertext, bobKey);
});

// Try decrypting with an unrelated key.
const unrelated = x25519.keygen();
const wrongKey = derivePairKey(
  toHex(unrelated.secretKey),
  toHex(alice.publicKey),
);

expectFailure('5. Wrong pair key', () => {
  decryptPayload(encrypted, wrongKey);
});

console.log('\nAll presence crypto tests passed.');
