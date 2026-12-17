/**
 * Encrypted City presence service (dependency-injected, no React, no direct storage/network).
 * Wiring to the real API, session and storage lives in cityPresenceRuntime.ts.
 *
 * Security rules enforced here:
 * - nothing is published unless sharing is enabled (checked on every publish)
 * - pair keys are derived in memory only and never persisted
 * - outgoing counters are strictly increasing per friend and persisted before sending
 * - incoming counters below the last authenticated one are rejected (replay)
 * - sender, recipient, expiry and payload shape are validated after decryption
 */
import { derivePairKey } from '@/crypto/pairKey';
import { isValidAction, isValidMood } from '@/components/city/data/cityActivities';
import type { Friend, FriendPresence } from '@/types/friends';

import {
  MAX_REMOTE_TTL_MS,
  MIN_PUBLISH_TTL_MS,
  createPayload,
  decryptFromFriend,
  encryptForFriend,
  isPresenceEligible,
  type CounterStore,
  type DecryptFailure,
  type PresenceApi,
} from './cityPresenceProtocol';

export type LocalIdentity = { deviceId: string; x25519PrivateKey: string };

export type PresenceServiceDeps = {
  api: PresenceApi;
  counters: CounterStore;
  getIdentity: () => Promise<LocalIdentity | null>;
  isSharingEnabled: () => Promise<boolean>;
  now?: () => number;
};

export type OutgoingPresence = { mood: string; action: string; expiresAt: string };

export type PublishReport = {
  sent: number;
  failed: number;
  skipped: 'private' | 'no-identity' | 'expired' | null;
};

export type FetchReport = {
  presence: Map<string, FriendPresence>; // keyed by Friend.id
  rejected: Partial<Record<DecryptFailure | 'replay', number>>;
};

const WITHDRAW_TTL_MS = 60_000;

export function createCityPresenceService(deps: PresenceServiceDeps) {
  const now = deps.now ?? Date.now;
  let identity: LocalIdentity | null = null;
  const pairKeys = new Map<string, { pub: string; owner: string; key: string }>();

  async function getIdentity() {
    if (!identity) identity = await deps.getIdentity();
    return identity;
  }

  function pairKeyFor(id: LocalIdentity, friend: Friend): string | null {
    const pub = friend.x25519PublicKey!.toLowerCase();
    const cached = pairKeys.get(friend.peerId.toLowerCase());
    if (cached && cached.pub === pub && cached.owner === id.deviceId) return cached.key;
    try {
      const key = derivePairKey(id.x25519PrivateKey, pub);
      pairKeys.set(friend.peerId.toLowerCase(), { pub, owner: id.deviceId, key });
      return key;
    } catch {
      return null;
    }
  }

  /** Persisted before sending so a counter is never reused, even after a crash. */
  async function nextCounter(key: string, floor = 0): Promise<number> {
    const last = await deps.counters.get(key);
    const next = Math.max(last + 1, now(), floor);
    await deps.counters.set(key, next);
    return next;
  }

  async function sendOne(
    id: LocalIdentity,
    friend: Friend,
    base: { mood: string; action: string; expiresAt: string },
  ): Promise<boolean> {
    const pairKey = pairKeyFor(id, friend);
    if (!pairKey) return false;

    const payload = createPayload({
      senderId: id.deviceId,
      recipientId: friend.peerId,
      updatedAt: new Date(now()).toISOString(),
      ...base,
    });
    const counterKey = `out:${friend.peerId.toLowerCase()}`;

    const attempt = async (counter: number) =>
      deps.api.put(friend.peerId, encryptForFriend(payload, pairKey, counter));

    let res = await attempt(await nextCounter(counterKey));
    if (res.status === 409) {
      // Server already holds a higher counter (e.g. after a restore). Jump ahead once.
      res = await attempt(await nextCounter(counterKey, now() + 1000));
    }
    return res.status === 200;
  }

  async function sendAll(
    base: { mood: string; action: string; expiresAt: string },
    friends: Friend[],
  ): Promise<PublishReport> {
    const id = await getIdentity();
    if (!id) return { sent: 0, failed: 0, skipped: 'no-identity' };

    const results = await Promise.allSettled(
      friends.filter(isPresenceEligible).map((f) => sendOne(id, f, base)),
    );
    const sent = results.filter((r) => r.status === 'fulfilled' && r.value).length;
    return { sent, failed: results.length - sent, skipped: null };
  }

  return {
    /** Publishes the user's current presence to every eligible friend (only if sharing is on). */
    async publish(local: OutgoingPresence, friends: Friend[]): Promise<PublishReport> {
      if (!(await deps.isSharingEnabled())) return { sent: 0, failed: 0, skipped: 'private' };

      const t = now();
      const expires = Date.parse(local.expiresAt);
      if (!Number.isFinite(expires) || expires - t < MIN_PUBLISH_TTL_MS) {
        return { sent: 0, failed: 0, skipped: 'expired' };
      }

      return sendAll(
        {
          mood: local.mood === '' || isValidMood(local.mood) ? local.mood : '',
          action: isValidAction(local.action) ? local.action : 'home',
          // Never claim more than receivers accept.
          expiresAt: new Date(Math.min(expires, t + MAX_REMOTE_TTL_MS - 60_000)).toISOString(),
        },
        friends,
      );
    },

    /**
     * Tells friends "back home, no mood" for a short time. Used when the user resets their presence
     * or turns sharing off, so friends do not keep seeing a stale activity. Reveals nothing else.
     */
    withdraw(friends: Friend[]): Promise<PublishReport> {
      return sendAll(
        { mood: '', action: 'home', expiresAt: new Date(now() + WITHDRAW_TTL_MS).toISOString() },
        friends,
      );
    },

    /** Fetches, decrypts and validates presence from friends. Invalid records are dropped. */
    async fetchFriendsPresence(friends: Friend[]): Promise<FetchReport> {
      const report: FetchReport = { presence: new Map(), rejected: {} };
      const id = await getIdentity();
      if (!id) return report;

      const byPeer = new Map<string, Friend>();
      friends.filter(isPresenceEligible).forEach((f) => byPeer.set(f.peerId.toLowerCase(), f));
      if (byPeer.size === 0) return report;

      const reject = (reason: DecryptFailure | 'replay') => {
        report.rejected[reason] = (report.rejected[reason] ?? 0) + 1;
      };

      const records = await deps.api.getAll();

      for (const record of records) {
        const friend = byPeer.get(String(record.owner_id).toLowerCase());
        if (!friend) continue; // not an accepted/eligible friend
        if (String(record.viewer_id).toLowerCase() !== id.deviceId.toLowerCase()) continue;

        const pairKey = pairKeyFor(id, friend);
        if (!pairKey) continue;

        const result = decryptFromFriend(record, {
          pairKey,
          friendDeviceId: friend.peerId,
          myDeviceId: id.deviceId,
          now: now(),
        });
        if (!result.ok) {
          reject(result.reason);
          continue;
        }

        // Replay protection. Equal counters are the same authenticated record being polled again
        // (still bound by its own expiry); anything lower is an old record replayed.
        const key = `in:${friend.peerId.toLowerCase()}`;
        const last = await deps.counters.get(key);
        if (result.counter < last) {
          reject('replay');
          continue;
        }
        if (result.counter > last) await deps.counters.set(key, result.counter);

        report.presence.set(friend.id, result.presence);
      }
      return report;
    },
  };
}

export type CityPresenceService = ReturnType<typeof createCityPresenceService>;