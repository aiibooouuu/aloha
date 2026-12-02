
import { describe, it, expect } from 'vitest';
import { ed25519 } from '@noble/curves/ed25519.js';
import { vi } from 'vitest';

vi.mock('@/storage/secureIdentity', () => ({
  getEd25519PrivateKey: vi.fn(),
}));

import {
  signPayloadWithPrivateKey,
  signAuthChallengeWithPrivateKey,
  verifyIdentitySignature,
} from './identitySigning';

describe('Identity Signing', () => {
  const privateKey = 'a'.repeat(64);

  const publicKey = Buffer.from(
    ed25519.getPublicKey(
      Uint8Array.from(
        privateKey.match(/.{2}/g)!.map((byte) => parseInt(byte, 16)),
      ),
    ),
  ).toString('hex');

  it('should sign and verify a payload', () => {
    const payload = 'Aloha backup test';

    const signature = signPayloadWithPrivateKey(
      payload,
      privateKey,
    );

    expect(
      verifyIdentitySignature(
        payload,
        signature,
        publicKey,
      ),
    ).toBe(true);
  });

  it('should reject a modified payload', () => {
    const signature = signPayloadWithPrivateKey(
      'Original payload',
      privateKey,
    );

    expect(
      verifyIdentitySignature(
        'Modified payload',
        signature,
        publicKey,
      ),
    ).toBe(false);
  });

  it('should reject an incorrect public key', () => {
    const signature = signPayloadWithPrivateKey(
      'Aloha backup test',
      privateKey,
    );

    const incorrectPublicKey = 'b'.repeat(64);

    expect(
      verifyIdentitySignature(
        'Aloha backup test',
        signature,
        incorrectPublicKey,
      ),
    ).toBe(false);
  });

  it('should sign raw recovery challenge bytes', () => {
    const challenge = 'ab'.repeat(32);

    const signature = signAuthChallengeWithPrivateKey(
      challenge,
      privateKey,
    );

    expect(signature).toHaveLength(128);

    expect(
      ed25519.verify(
        Uint8Array.from(
          signature.match(/.{2}/g)!.map((byte) => parseInt(byte, 16)),
        ),
        Uint8Array.from(
          challenge.match(/.{2}/g)!.map((byte) => parseInt(byte, 16)),
        ),
        Uint8Array.from(
          publicKey.match(/.{2}/g)!.map((byte) => parseInt(byte, 16)),
        ),
      ),
    ).toBe(true);
  });

  it('should reject an invalid challenge format', () => {
    expect(() =>
      signAuthChallengeWithPrivateKey(
        'invalid-challenge',
        privateKey,
      ),
    ).toThrow();
  });
});
