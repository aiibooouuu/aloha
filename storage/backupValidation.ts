
import { x25519 } from '@noble/curves/ed25519.js';
import { ed25519 } from '@noble/curves/ed25519.js';

import type { BackupPayload } from '@/types/backup';

const HEX_32_BYTES = /^[0-9a-f]{64}$/i;
const MAX_DIARY_ENTRIES = 100_000;
const MAX_DAILY_RECORDS = 100_000;
const MAX_FRIENDS = 10_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;

  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp);
}

function isHex32(value: unknown): value is string {
  return typeof value === 'string' && HEX_32_BYTES.test(value);
}

function validateIdentity(identity: unknown): boolean {
  if (!isRecord(identity)) return false;

  const {
    deviceId,
    x25519PublicKey,
    ed25519PublicKey,
    x25519PrivateKey,
    ed25519PrivateKey,
    createdAt,
  } = identity;

  if (
    !isNonEmptyString(deviceId) ||
    !isHex32(x25519PublicKey) ||
    !isHex32(ed25519PublicKey) ||
    !isHex32(x25519PrivateKey) ||
    !isHex32(ed25519PrivateKey) ||
    !isIsoDate(createdAt)
  ) {
    return false;
  }

  try {
    const derivedEd25519PublicKey = ed25519.getPublicKey(
      Uint8Array.from(
        ed25519PrivateKey.match(/.{2}/g)!.map((byte) => parseInt(byte, 16)),
      ),
    );

    const derivedX25519PublicKey = x25519.getPublicKey(
      Uint8Array.from(
        x25519PrivateKey.match(/.{2}/g)!.map((byte) => parseInt(byte, 16)),
      ),
    );

    const expectedEdPublicKey = ed25519PublicKey.toLowerCase();
    const expectedXPublicKey = x25519PublicKey.toLowerCase();

    const actualEdPublicKey = Array.from(derivedEd25519PublicKey)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');

    const actualXPublicKey = Array.from(derivedX25519PublicKey)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');

    return (
      deviceId === `aloha_${expectedEdPublicKey.slice(0, 32)}` &&
      actualEdPublicKey === expectedEdPublicKey &&
      actualXPublicKey === expectedXPublicKey
    );
  } catch {
    return false;
  }
}

function validateProfile(
  profile: unknown,
  deviceId: string,
): boolean {
  if (profile === null) return true;
  if (!isRecord(profile)) return false;

  return (
    typeof profile.name === 'string' &&
    isNonEmptyString(profile.avatarSeed) &&
    isIsoDate(profile.createdAt) &&
    (
      profile.username === undefined ||
      (
        isNonEmptyString(profile.username) &&
        profile.username === deviceId
      )
    )
  );
}

function validateDiaryEntries(entries: unknown): boolean {
  if (!Array.isArray(entries) || entries.length > MAX_DIARY_ENTRIES) {
    return false;
  }

  return entries.every((entry) => {
    if (!isRecord(entry)) return false;

    return (
      isNonEmptyString(entry.id) &&
      isNonEmptyString(entry.date) &&
      typeof entry.title === 'string' &&
      typeof entry.content === 'string' &&
      (entry.mood === null ||
      ['great', 'good', 'okay', 'low', 'rough'].includes(
        String(entry.mood),
      ))&&
      isIsoDate(entry.createdAt) &&
      isIsoDate(entry.updatedAt)
    );
  });
}

function validateChecklistItems(items: unknown): boolean {
  if (!Array.isArray(items)) return false;

  return items.every((item) => {
    if (!isRecord(item)) return false;

    return (
      isNonEmptyString(item.id) &&
      typeof item.title === 'string' &&
      typeof item.completed === 'boolean' &&
      ['quick', 'standard', 'major'].includes(String(item.weight))
    );
  });
}

function validateDailyHistory(history: unknown): boolean {
  if (!Array.isArray(history) || history.length > MAX_DAILY_RECORDS) {
    return false;
  }

  return history.every((record) => {
    if (!isRecord(record)) return false;

    return (
      isNonEmptyString(record.date) &&
      isIsoDate(record.startedAt) &&
      validateChecklistItems(record.homeItems) &&
      validateChecklistItems(record.workItems) &&
      typeof record.homeScore === 'number' &&
      Number.isFinite(record.homeScore) &&
      typeof record.workScore === 'number' &&
      Number.isFinite(record.workScore) &&
      typeof record.compositeScore === 'number' &&
      Number.isFinite(record.compositeScore) &&
      (record.completedAt === null || isIsoDate(record.completedAt))
    );
  });
}

function validateFriends(friends: unknown): boolean {
  if (!Array.isArray(friends) || friends.length > MAX_FRIENDS) {
    return false;
  }

  const ids = new Set<string>();
  const peerIds = new Set<string>();

  return friends.every((friend) => {
    if (!isRecord(friend)) return false;

    if (
      !isNonEmptyString(friend.id) ||
      !isNonEmptyString(friend.name) ||
      !isNonEmptyString(friend.peerId) ||
      !isNonEmptyString(friend.identityPublicKey)
    ) {
      return false;
    }

    if (ids.has(friend.id) || peerIds.has(friend.peerId)) {
      return false;
    }

    ids.add(friend.id);
    peerIds.add(friend.peerId);

    return (
      (friend.avatarSeed === undefined ||
        typeof friend.avatarSeed === 'string') &&
      (friend.hidden === undefined ||
        typeof friend.hidden === 'boolean') &&
      (friend.houseIndex === undefined ||
        (typeof friend.houseIndex === 'number' &&
          Number.isInteger(friend.houseIndex)))
    );
  });
}

export function validateBackupPayload(
  value: unknown,
): value is BackupPayload {
  if (!isRecord(value)) return false;

  if (
    value.schemaVersion !== 1 ||
    !isIsoDate(value.createdAt) ||
    !validateIdentity(value.identity) ||
    !validateProfile(
      value.profile,
      (value.identity as { deviceId: string }).deviceId,
    ) ||
    !validateDiaryEntries(value.diaryEntries) ||
    !validateDailyHistory(value.dailyHistory) ||
    !validateFriends(value.friends)
  ) {
    return false;
  }

  if (!isRecord(value.preferences)) return false;

  return (
    (value.preferences.themeMode === 'light' ||
      value.preferences.themeMode === 'dark') &&
    (value.preferences.homeMode === 'home' ||
      value.preferences.homeMode === 'work')
  );
}
