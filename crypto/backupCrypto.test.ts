import { vi } from 'vitest';

vi.mock('./random', () => ({
  getRandomBytes: (length: number) =>
    new Uint8Array(length).fill(7),
}));



import { describe, it, expect } from 'vitest';

import {
encryptBackup,
decryptBackup,
} from './backupCrypto';

describe('Backup Crypto', () => {
const encryptionKey = 'a'.repeat(64);

const sampleBackup = JSON.stringify({
    version: 1,
    displayName: 'Test User',
    diary: ['Day 1', 'Day 2'],
    goals: ['Learn React'],
});

it('should encrypt and decrypt a backup', () => {
    const encrypted = encryptBackup(
    sampleBackup,
    encryptionKey,
    );

    const decrypted = decryptBackup(
    encrypted.ciphertext,
    encrypted.nonce,
    encryptionKey,
    );

    expect(decrypted).toBe(sampleBackup);
});

it('should generate a 24-byte nonce', () => {
    const encrypted = encryptBackup(
    sampleBackup,
    encryptionKey,
    );

    expect(encrypted.nonce).toHaveLength(48);
});

it('should reject an incorrect encryption key', () => {
    const encrypted = encryptBackup(
    sampleBackup,
    encryptionKey,
    );

    expect(() =>
    decryptBackup(
        encrypted.ciphertext,
        encrypted.nonce,
        'b'.repeat(64),
    ),
    ).toThrow();
});

it('should reject modified ciphertext', () => {
    const encrypted = encryptBackup(
    sampleBackup,
    encryptionKey,
    );

    const modifiedCiphertext =
    (encrypted.ciphertext[0] === 'a' ? 'b' : 'a') +
    encrypted.ciphertext.slice(1);

    expect(() =>
    decryptBackup(
        modifiedCiphertext,
        encrypted.nonce,
        encryptionKey,
    ),
    ).toThrow();
});

it('should reject an invalid nonce', () => {
    const encrypted = encryptBackup(
    sampleBackup,
    encryptionKey,
    );

    expect(() =>
    decryptBackup(
        encrypted.ciphertext,
        '0'.repeat(48),
        encryptionKey,
    ),
    ).toThrow();
});
});
