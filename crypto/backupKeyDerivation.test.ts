import { describe, it, expect } from 'vitest';
import { ed25519 } from '@noble/curves/ed25519.js';

import {
  generateBackupRecoveryPhrase,
  validateBackupRecoveryPhrase,
  deriveBackupEncryptionKey,
  deriveBackupRecoverySigningKey,
} from './backupKeyDerivation';

describe('Backup Key Derivation', () => {
  it('generates a valid 12-word recovery phrase', () => {
    const phrase = generateBackupRecoveryPhrase();

    expect(phrase.split(' ')).toHaveLength(12);
    expect(validateBackupRecoveryPhrase(phrase)).toBe(true);
  });

  it('derives the same encryption key from the same phrase', () => {
    const phrase = generateBackupRecoveryPhrase();

    const key1 = deriveBackupEncryptionKey(phrase);
    const key2 = deriveBackupEncryptionKey(phrase);

    expect(key1).toBe(key2);
    expect(key1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('derives the same recovery signing keys from the same phrase', () => {
    const phrase = generateBackupRecoveryPhrase();

    const keys1 = deriveBackupRecoverySigningKey(phrase);
    const keys2 = deriveBackupRecoverySigningKey(phrase);

    expect(keys1).toEqual(keys2);
  });

  it('keeps encryption and signing keys separate', () => {
    const phrase = generateBackupRecoveryPhrase();

    const encryptionKey = deriveBackupEncryptionKey(phrase);
    const signingKeys = deriveBackupRecoverySigningKey(phrase);

    expect(encryptionKey).not.toBe(signingKeys.privateKey);
  });

  it('derives the correct public key from the recovery private key', () => {
    const phrase = generateBackupRecoveryPhrase();

    const keys = deriveBackupRecoverySigningKey(phrase);
    const expectedPublicKey = Buffer.from(
      ed25519.getPublicKey(Buffer.from(keys.privateKey, 'hex')),
    ).toString('hex');

    expect(keys.publicKey).toBe(expectedPublicKey);
  });

  it('rejects invalid recovery phrases', () => {
    const invalidPhrase = 'this is not a valid recovery phrase';

    expect(validateBackupRecoveryPhrase(invalidPhrase)).toBe(false);
    expect(() => deriveBackupEncryptionKey(invalidPhrase)).toThrow();
    expect(() => deriveBackupRecoverySigningKey(invalidPhrase)).toThrow();
  });
});