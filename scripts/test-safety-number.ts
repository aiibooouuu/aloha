import { x25519, ed25519 } from '@noble/curves/ed25519.js';
import { createSafetyNumberV3, verifySafetyNumberV3 } from '../crypto/safetyNumber';

const aliceX = x25519.keygen();
const aliceE = ed25519.keygen();

const bobX = x25519.keygen();
const bobE = ed25519.keygen();

const aliceNumber = createSafetyNumberV3(
  Buffer.from(aliceX.publicKey).toString('hex'),
  Buffer.from(aliceE.publicKey).toString('hex'),
  Buffer.from(bobX.publicKey).toString('hex'),
  Buffer.from(bobE.publicKey).toString('hex'),
);

const bobNumber = createSafetyNumberV3(
  Buffer.from(bobX.publicKey).toString('hex'),
  Buffer.from(bobE.publicKey).toString('hex'),
  Buffer.from(aliceX.publicKey).toString('hex'),
  Buffer.from(aliceE.publicKey).toString('hex'),
);

if (aliceNumber !== bobNumber) {
  throw new Error('Safety numbers do not match.');
}

if (!verifySafetyNumberV3(
  aliceNumber ? Buffer.from(aliceX.publicKey).toString('hex') : '',
  Buffer.from(aliceE.publicKey).toString('hex'),
  Buffer.from(bobX.publicKey).toString('hex'),
  Buffer.from(bobE.publicKey).toString('hex'),
  aliceNumber,
)) {
  throw new Error('Safety number verification failed.');
}

console.log('Safety number symmetry: passed.');
console.log('Safety number verification: passed.');