
/**
 * Aloha City presence protocol (pure logic, no networking, no storage).
 *
 * Plaintext payload (encrypted with the per-friend X25519 pair key, XChaCha20-Poly1305):
 *   { version, senderId, recipientId, mood, action, updatedAt, expiresAt }
 *
 * senderId/recipientId are V3 device IDs inside the authenticated plaintext.
 * The pair key is symmetric, so without them a malicious relay could reflect
 * your own record back to you as your friend's.
 *
 * The envelope's expiresAt is NOT authenticated, so receivers only trust
 * the inner expiresAt.
 */
import { decryptPayload, encryptPayload } from '@/crypto/presenceCrypto';
import type { Friend, FriendPresence } from '@/types/friends';

export const PRESENCE_VERSION = 1 as const;
export const MAX_REMOTE_TTL_MS = 5 * 60 * 60 * 1000;
export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
export const MIN_PUBLISH_TTL_MS = 5_000;

const ID_RE = /^[a-z0-9_-]{0,32}$/;
const DEVICE_ID_RE = /^aloha_[0-9a-f]{32}$/i;
const PUBKEY_RE = /^[0-9a-f]{64}$/i;

export const isV3DeviceId = (v: unknown): v is string =>
  typeof v === 'string' && DEVICE_ID_RE.test(v);

export const isX25519PublicKey = (v: unknown): v is string =>
  typeof v === 'string' && PUBKEY_RE.test(v);

/**
 * Only V3 friends with a valid deviceId and X25519 public key
 * can exchange presence.
 *
 * IMPORTANT:
 * friend.peerId is the legacy relay identity.
 * friend.deviceId is the V3 authenticated device identity.
 */
export function isPresenceEligible(friend: Friend): boolean {
  return (
    isV3DeviceId(friend.deviceId) &&
    isX25519PublicKey(friend.x25519PublicKey) &&
    friend.connectionState !== 'blocked'
  );
}

/* ---------------------------- shared contracts --------------------------- */

export type CityPresencePayload = {
  version: 1;
  senderId: string;
  recipientId: string;
  mood: string;
  action: string;
  updatedAt: string;
  expiresAt: string;
};

/** Row returned by GET /presence (PostgreSQL BIGINT may arrive as a string). */
export type EncryptedPresenceRecord = {
  owner_id: string;
  viewer_id: string;
  ciphertext: string;
  nonce: string;
  counter: number | string;
  expires_at: string;
  updated_at: string;
};

export type PublishBody = {
  ciphertext: string;
  nonce: string;
  counter: number;
  expiresAt: string;
};

export type PresenceApi = {
  /** PUT /presence/:friendDeviceId. Resolves with the HTTP status (401 is handled inside). */
  put(friendDeviceId: string, body: PublishBody): Promise<{ status: number }>;
  /** GET /presence. Rejects on network or server failure. */
  getAll(): Promise<EncryptedPresenceRecord[]>;
};

export type CounterStore = {
  get(key: string): Promise<number>;
  /** Must only ever raise the stored value. */
  set(key: string, value: number): Promise<void>;
};

/* -------------------------------- encode -------------------------------- */

export function createPayload(input: {
  senderId: string;
  recipientId: string;
  mood: string;
  action: string;
  updatedAt: string;
  expiresAt: string;
}): CityPresencePayload {
  return {
    version: PRESENCE_VERSION,
    senderId: input.senderId.toLowerCase(),
    recipientId: input.recipientId.toLowerCase(),
    mood: input.mood,
    action: input.action,
    updatedAt: input.updatedAt,
    expiresAt: input.expiresAt,
  };
}

export function encryptForFriend(
  payload: CityPresencePayload,
  pairKey: string,
  counter: number,
): PublishBody {
  const enc = encryptPayload(JSON.stringify(payload), pairKey, counter);

  return {
    ciphertext: enc.ciphertext,
    nonce: enc.nonce,
    counter: enc.counter,
    expiresAt: payload.expiresAt,
  };
}

/* -------------------------------- decode -------------------------------- */

export function parsePayload(plaintext: string): CityPresencePayload | null {
  let value: unknown;

  try {
    value = JSON.parse(plaintext);
  } catch {
    return null;
  }

  if (!value || typeof value !== 'object') return null;

  const p = value as Record<string, unknown>;

  const ok =
    p.version === PRESENCE_VERSION &&
    typeof p.senderId === 'string' &&
    typeof p.recipientId === 'string' &&
    typeof p.mood === 'string' &&
    ID_RE.test(p.mood) &&
    typeof p.action === 'string' &&
    p.action.length > 0 &&
    ID_RE.test(p.action) &&
    typeof p.updatedAt === 'string' &&
    Number.isFinite(Date.parse(p.updatedAt)) &&
    typeof p.expiresAt === 'string' &&
    Number.isFinite(Date.parse(p.expiresAt));

  return ok ? (p as unknown as CityPresencePayload) : null;
}

export type DecryptFailure =
  | 'bad-record'
  | 'auth-failed'
  | 'bad-payload'
  | 'wrong-sender'
  | 'wrong-recipient'
  | 'expired'
  | 'too-long'
  | 'future';

export type DecryptResult =
  | { ok: true; presence: FriendPresence; counter: number }
  | { ok: false; reason: DecryptFailure };

export function decryptFromFriend(
  record: EncryptedPresenceRecord,
  ctx: {
    pairKey: string;
    friendDeviceId: string;
    myDeviceId: string;
    now: number;
  },
): DecryptResult {
  const fail = (reason: DecryptFailure): DecryptResult => ({
    ok: false,
    reason,
  });

  const counter = Number(record.counter);

  if (!Number.isSafeInteger(counter) || counter < 0) {
    return fail('bad-record');
  }

  if (
    typeof record.ciphertext !== 'string' ||
    typeof record.nonce !== 'string'
  ) {
    return fail('bad-record');
  }

  let plaintext: string;

  try {
    plaintext = decryptPayload(
      {
        nonce: record.nonce,
        ciphertext: record.ciphertext,
        counter,
      },
      ctx.pairKey,
    );
  } catch {
    return fail('auth-failed');
  }

  const payload = parsePayload(plaintext);

  if (!payload) return fail('bad-payload');

  if (
    payload.senderId.toLowerCase() !== ctx.friendDeviceId.toLowerCase()
  ) {
    return fail('wrong-sender');
  }

  if (
    payload.recipientId.toLowerCase() !== ctx.myDeviceId.toLowerCase()
  ) {
    return fail('wrong-recipient');
  }

  const expires = Date.parse(payload.expiresAt);
  const updated = Date.parse(payload.updatedAt);

  if (expires <= ctx.now) return fail('expired');
  if (expires > ctx.now + MAX_REMOTE_TTL_MS) return fail('too-long');
  if (updated > ctx.now + MAX_CLOCK_SKEW_MS) return fail('future');

  return {
    ok: true,
    counter,
    presence: {
      mood: payload.mood,
      action: payload.action,
      expiresAt: new Date(expires).toISOString(),
      counter,
    },
  };
}
