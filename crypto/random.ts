
/**
 * Aloha Crypto Random Source
 *
 * Provides cryptographically secure random bytes
 * using Expo Crypto.
 */

import * as ExpoCrypto from 'expo-crypto';

export function getRandomBytes(
  length: number,
): Uint8Array {
  if (
    !Number.isSafeInteger(length) ||
    length <= 0
  ) {
    throw new Error(
      'Random byte length must be a positive integer.',
    );
  }

  const bytes = new Uint8Array(length);

  ExpoCrypto.getRandomValues(bytes);

  return bytes;
}
