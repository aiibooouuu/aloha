
/**
 * Aloha Safety Number
 *
 * Legacy:
 *   Supports compressed secp256k1 public keys.
 *
 * V3:
 *   Verifies the complete X25519 + Ed25519 identity.
 *
 * Both peers calculate the same safety number regardless
 * of which side performs the calculation.
 */

import { sha256 } from '@noble/hashes/sha2.js';

const LEGACY_VERSION = 'aloha-safety-v1';
const V3_VERSION = 'aloha-safety-v3';

const SAFETY_NUMBER_GROUP_LENGTH = 5;
const SAFETY_NUMBER_GROUPS = 12;

/**
 * Legacy safety number for secp256k1 connections.
 */
export function createSafetyNumber(
  localPublicKey: string,
  peerPublicKey: string,
): string {
  const normalizedLocal = normalizePublicKey(
    localPublicKey,
    66,
    'secp256k1',
  );

  const normalizedPeer = normalizePublicKey(
    peerPublicKey,
    66,
    'secp256k1',
  );

  return calculateSafetyNumber(
    LEGACY_VERSION,
    [normalizedLocal, normalizedPeer],
  );
}

/**
 * Verifies a legacy safety number.
 */
export function verifySafetyNumber(
  localPublicKey: string,
  peerPublicKey: string,
  expectedSafetyNumber: string,
): boolean {
  const actual = createSafetyNumber(
    localPublicKey,
    peerPublicKey,
  );

  return (
    normalizeSafetyNumber(actual) ===
    normalizeSafetyNumber(expectedSafetyNumber)
  );
}

/**
 * V3 safety number using both public keys from each device.
 */
export function createSafetyNumberV3(
  localX25519PublicKey: string,
  localEd25519PublicKey: string,
  peerX25519PublicKey: string,
  peerEd25519PublicKey: string,
): string {
  const keys = [
    normalizePublicKey(localX25519PublicKey, 64, 'X25519'),
    normalizePublicKey(localEd25519PublicKey, 64, 'Ed25519'),
    normalizePublicKey(peerX25519PublicKey, 64, 'X25519'),
    normalizePublicKey(peerEd25519PublicKey, 64, 'Ed25519'),
  ];

  return calculateSafetyNumber(V3_VERSION, keys);
}

/**
 * Verifies a V3 safety number.
 */
export function verifySafetyNumberV3(
  localX25519PublicKey: string,
  localEd25519PublicKey: string,
  peerX25519PublicKey: string,
  peerEd25519PublicKey: string,
  expectedSafetyNumber: string,
): boolean {
  const actual = createSafetyNumberV3(
    localX25519PublicKey,
    localEd25519PublicKey,
    peerX25519PublicKey,
    peerEd25519PublicKey,
  );

  return (
    normalizeSafetyNumber(actual) ===
    normalizeSafetyNumber(expectedSafetyNumber)
  );
}

function normalizePublicKey(
  publicKey: string,
  expectedLength: number,
  algorithm: string,
): string {
  const normalized = publicKey.trim().toLowerCase();

  if (
    normalized.length !== expectedLength ||
    !/^[0-9a-f]+$/.test(normalized)
  ) {
    throw new Error(`Invalid ${algorithm} public key.`);
  }

  return normalized;
}

function calculateSafetyNumber(
  version: string,
  publicKeys: string[],
): string {
  const orderedKeys = [...publicKeys].sort();

  const input = `${version}|${orderedKeys.join('|')}`;

  const hash = sha256(
    new TextEncoder().encode(input),
  );

  const digits = bytesToDecimalDigits(hash);

  return formatSafetyNumber(digits);
}

function bytesToDecimalDigits(
  bytes: Uint8Array,
): string {
  return Array.from(bytes)
    .map((value) => value.toString(10).padStart(3, '0'))
    .join('');
}

function formatSafetyNumber(
  digits: string,
): string {
  const requiredLength =
    SAFETY_NUMBER_GROUPS * SAFETY_NUMBER_GROUP_LENGTH;

  let output = '';

  for (let index = 0; index < requiredLength; index += 1) {
    const sourceDigit =
      digits.charCodeAt(index % digits.length) - 48;

    output += String(sourceDigit);
  }

  const groups: string[] = [];

  for (
    let index = 0;
    index < output.length;
    index += SAFETY_NUMBER_GROUP_LENGTH
  ) {
    groups.push(
      output.slice(index, index + SAFETY_NUMBER_GROUP_LENGTH),
    );
  }

  return groups.join(' ');
}

function normalizeSafetyNumber(
  value: string,
): string {
  return value.replace(/\s+/g, '').trim();
}
