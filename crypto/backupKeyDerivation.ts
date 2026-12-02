
import {
  generateMnemonic,
  mnemonicToSeedSync,
  validateMnemonic,
} from '@scure/bip39';

import { wordlist } from '@scure/bip39/wordlists/english.js';

import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { ed25519 } from '@noble/curves/ed25519.js';

const BACKUP_SALT = new TextEncoder().encode(
  'aloha-backup-kdf-salt-v1',
);

const BACKUP_INFO = new TextEncoder().encode(
  'aloha-backup-encryption-key-v1',
);

const RECOVERY_SIGNING_INFO = new TextEncoder().encode(
  'aloha-backup-recovery-signing-key-v1',
);

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function normalizePhrase(phrase: string): string {
  return phrase
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * Generates a new 12-word BIP-39 recovery phrase.
 */
export function generateBackupRecoveryPhrase(): string {
  return generateMnemonic(wordlist, 128);
}

/**
 * Validates the recovery phrase and its BIP-39 checksum.
 */
export function validateBackupRecoveryPhrase(
  phrase: string,
): boolean {
  if (typeof phrase !== 'string') {
    return false;
  }

  return validateMnemonic(normalizePhrase(phrase), wordlist);
}

/**
 * Derives the dedicated 32-byte backup encryption key.
 */
export function deriveBackupEncryptionKey(
  phrase: string,
): string {
  const normalizedPhrase = normalizePhrase(phrase);

  if (!validateMnemonic(normalizedPhrase, wordlist)) {
    throw new Error(
      'Invalid recovery phrase. Check all 12 words and their order.',
    );
  }

  const seed = mnemonicToSeedSync(normalizedPhrase);

  try {
    const encryptionKey = hkdf(
      sha256,
      seed,
      BACKUP_SALT,
      BACKUP_INFO,
      32,
    );

    try {
      return bytesToHex(encryptionKey);
    } finally {
      encryptionKey.fill(0);
    }
  } finally {
    seed.fill(0);
  }
}

export type RecoverySigningKeys = {
  privateKey: string;
  publicKey: string;
};

/**
 * Derives an independent Ed25519 recovery signing key pair.
 *
 * This key pair is separate from the backup encryption key.
 * The private key stays on the device.
 * Only the public key is registered with the server.
 */
export function deriveBackupRecoverySigningKey(
  phrase: string,
): RecoverySigningKeys {
  const normalizedPhrase = normalizePhrase(phrase);

  if (!validateMnemonic(normalizedPhrase, wordlist)) {
    throw new Error(
      'Invalid recovery phrase. Check all 12 words and their order.',
    );
  }

  const seed = mnemonicToSeedSync(normalizedPhrase);

  try {
    const privateKeyBytes = hkdf(
      sha256,
      seed,
      BACKUP_SALT,
      RECOVERY_SIGNING_INFO,
      32,
    );

    try {
      const publicKeyBytes = ed25519.getPublicKey(
        privateKeyBytes,
      );

      return {
        privateKey: bytesToHex(privateKeyBytes),
        publicKey: bytesToHex(publicKeyBytes),
      };
    } finally {
      privateKeyBytes.fill(0);
    }
  } finally {
    seed.fill(0);
  }
}
