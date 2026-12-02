
import { describe, expect, it } from 'vitest';
import { ed25519, x25519 } from '@noble/curves/ed25519.js';

import { validateBackupPayload } from './backupValidation';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function createValidPayload() {
  const edPrivateKey = new Uint8Array(32).fill(1);
  const xPrivateKey = new Uint8Array(32).fill(2);

  const edPublicKey = toHex(ed25519.getPublicKey(edPrivateKey));
  const xPublicKey = toHex(x25519.getPublicKey(xPrivateKey));

  return {
    schemaVersion: 1 as const,
    createdAt: new Date().toISOString(),

    identity: {
      deviceId: `aloha_${edPublicKey.slice(0, 32)}`,
      x25519PublicKey: xPublicKey,
      ed25519PublicKey: edPublicKey,
      x25519PrivateKey: toHex(xPrivateKey),
      ed25519PrivateKey: toHex(edPrivateKey),
      createdAt: new Date().toISOString(),
    },

    profile: null,
    diaryEntries: [],
    dailyHistory: [],
    friends: [],

    preferences: {
      themeMode: 'dark' as const,
      homeMode: 'home' as const,
    },
  };
}

describe('validateBackupPayload', () => {
  it('accepts a valid backup payload', () => {
    expect(validateBackupPayload(createValidPayload())).toBe(true);
  });

  it('rejects an unsupported schema version', () => {
    const payload = {
      ...createValidPayload(),
      schemaVersion: 2,
    };

    expect(validateBackupPayload(payload)).toBe(false);
  });

  it('rejects an invalid device ID', () => {
    const payload = createValidPayload();
    payload.identity.deviceId = 'invalid-device';

    expect(validateBackupPayload(payload)).toBe(false);
  });

  it('rejects a mismatched Ed25519 private key', () => {
    const payload = createValidPayload();
    payload.identity.ed25519PrivateKey = '03'.repeat(32);

    expect(validateBackupPayload(payload)).toBe(false);
  });

  it('rejects a mismatched X25519 public key', () => {
    const payload = createValidPayload();
    payload.identity.x25519PublicKey = '04'.repeat(32);

    expect(validateBackupPayload(payload)).toBe(false);
  });

  it('rejects an invalid theme preference', () => {
    const payload = createValidPayload();

    const invalidPayload = {
      ...payload,
      preferences: {
        ...payload.preferences,
        themeMode: 'blue',
      },
    };

    expect(validateBackupPayload(invalidPayload)).toBe(false);
  });

  it('rejects malformed diary entries', () => {
    const payload = {
      ...createValidPayload(),
      diaryEntries: [{ id: 'entry-1' }],
    };

    expect(validateBackupPayload(payload)).toBe(false);
  });

  it('rejects malformed daily records', () => {
    const payload = {
      ...createValidPayload(),
      dailyHistory: [{ date: '2026-11-11' }],
    };

    expect(validateBackupPayload(payload)).toBe(false);
  });

  it('rejects malformed friend records', () => {
    const payload = {
      ...createValidPayload(),
      friends: [{ id: 'friend-1' }],
    };

    expect(validateBackupPayload(payload)).toBe(false);
  });

  it('rejects null or non-object input', () => {
    expect(validateBackupPayload(null)).toBe(false);
    expect(validateBackupPayload('not a backup')).toBe(false);
  });
});
