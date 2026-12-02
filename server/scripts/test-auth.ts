
import {
  generateKeyPairSync,
  sign,
} from 'node:crypto';

import { createChallenge } from '../src/auth/challenge.js';
import { verifyAuthChallenge } from '../src/auth/verify.js';

const generateIdentity = () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');

  const publicKeyDer = publicKey.export({
    format: 'der',
    type: 'spki',
  }) as Buffer;

  return {
    publicKey: publicKeyDer.subarray(-32).toString('hex'),
    privateKey,
  };
};

const identity = generateIdentity();
const wrongIdentity = generateIdentity();

const deviceId = 'test-device-001';

const authChallenge = createChallenge(deviceId);

const signature = sign(
  null,
  Buffer.from(authChallenge.challenge, 'hex'),
  identity.privateKey
).toString('hex');

const valid = verifyAuthChallenge({
  deviceId,
  challenge: authChallenge.challenge,
  signature,
  ed25519PublicKey: identity.publicKey,
});

console.log('Valid signature:', valid);

const replay = verifyAuthChallenge({
  deviceId,
  challenge: authChallenge.challenge,
  signature,
  ed25519PublicKey: identity.publicKey,
});

console.log('Replay rejected:', !replay);

const tamperedChallenge = createChallenge(deviceId);

const tampered = verifyAuthChallenge({
  deviceId,
  challenge: tamperedChallenge.challenge,
  signature: '00'.repeat(64),
  ed25519PublicKey: identity.publicKey,
});

console.log('Tampered signature rejected:', !tampered);

const wrongKeyChallenge = createChallenge(deviceId);

const wrongKeySignature = sign(
  null,
  Buffer.from(wrongKeyChallenge.challenge, 'hex'),
  identity.privateKey
).toString('hex');

const wrongKey = verifyAuthChallenge({
  deviceId,
  challenge: wrongKeyChallenge.challenge,
  signature: wrongKeySignature,
  ed25519PublicKey: wrongIdentity.publicKey,
});

console.log('Wrong public key rejected:', !wrongKey);
