import { describe, expect, it } from 'vitest';
import { x25519 } from '@noble/curves/ed25519.js';
import { randomBytes } from '@noble/ciphers/utils.js';

import type { Friend } from '@/types/friends';
import { derivePairKey } from '@/crypto/pairKey';
import { encryptPayload } from '@/crypto/presenceCrypto';
import { createCityPresenceService } from './cityPresenceService';
import {
  createPayload,
  encryptForFriend,
  type CounterStore,
  type EncryptedPresenceRecord,
  type PresenceApi,
} from './cityPresenceProtocol';

/* ----------------------------- test harness ----------------------------- */

const T0 = Date.parse('2026-12-16T12:00:00Z');
const hex = (b: Uint8Array) => Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
const iso = (ms: number) => new Date(ms).toISOString();

function makeUser(tag: string) {
  const priv = hex(randomBytes(32));
  const pub = hex(x25519.getPublicKey(Uint8Array.from(Buffer.from(priv, 'hex'))));
  const deviceId = `aloha_${tag.repeat(32).slice(0, 32)}`;
  return { priv, pub, deviceId };
}
type User = ReturnType<typeof makeUser>;

function asFriend(of: User, extra: Partial<Friend> = {}): Friend {
  return {
    id: `friend-${of.deviceId}`,
    name: 'x',
    avatarUri: null,
    peerId: of.deviceId,
    deviceId: of.deviceId,
    x25519PublicKey: of.pub,
    identityPublicKey: 'k',
    status: 'online',
    activity: '',
    lastSeenAt: null,
    connectionState: 'connected',
    safetyNumber: null,
    safetyNumberVerified: false,
    addedAt: '',
    updatedAt: '',
    ...extra,
  } as Friend;
}

function memoryCounters(): CounterStore & { data: Record<string, number> } {
  const data: Record<string, number> = {};
  return {
    data,
    get: async (k) => data[k] ?? 0,
    set: async (k, v) => { if (v > (data[k] ?? 0)) data[k] = v; },
  };
}

/** In-memory stand-in for the server: same rules (counter must increase, viewer-scoped reads). */
function fakeServer() {
  const rows = new Map<string, EncryptedPresenceRecord>();
  const apiFor = (me: User): PresenceApi => ({
    async put(friendId, body) {
      if (Date.parse(body.expiresAt) <= T0) return { status: 400 };
      const key = `${me.deviceId}>${friendId}`;
      const existing = rows.get(key);
      if (existing && Number(existing.counter) >= body.counter) return { status: 409 };
      rows.set(key, {
        owner_id: me.deviceId, viewer_id: friendId, ciphertext: body.ciphertext, nonce: body.nonce,
        counter: String(body.counter), // BIGINT arrives as a string
        expires_at: body.expiresAt, updated_at: iso(T0),
      });
      return { status: 200 };
    },
    async getAll() {
      return [...rows.values()].filter((r) => r.viewer_id === me.deviceId && Date.parse(r.expires_at) > T0);
    },
  });
  return { rows, apiFor };
}

function serviceFor(me: User, server: ReturnType<typeof fakeServer>, opts: { sharing?: boolean; counters?: CounterStore; now?: number } = {}) {
  const counters = opts.counters ?? memoryCounters();
  const service = createCityPresenceService({
    api: server.apiFor(me),
    counters,
    getIdentity: async () => ({ deviceId: me.deviceId, x25519PrivateKey: me.priv }),
    isSharingEnabled: async () => opts.sharing ?? true,
    now: () => opts.now ?? T0,
  });
  return { service, counters };
}

const presence = (extra = {}) => ({ mood: 'happy', action: 'music', expiresAt: iso(T0 + 3_600_000), ...extra });

/* --------------------------------- tests -------------------------------- */

describe('encrypted city presence', () => {
  it('round-trips presence from A to B and keeps plaintext off the server', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    const a = serviceFor(A, server).service;
    const b = serviceFor(B, server).service;

    const report = await a.publish(presence(), [asFriend(B)]);
    expect(report).toMatchObject({ sent: 1, failed: 0, skipped: null });

    const stored = JSON.stringify([...server.rows.values()]);
    expect(stored).not.toContain('music');
    expect(stored).not.toContain('happy');

    const got = await b.fetchFriendsPresence([asFriend(A)]);
    const p = got.presence.get(asFriend(A).id)!;
    expect(p.mood).toBe('happy');
    expect(p.action).toBe('music');
    expect(Date.parse(p.expiresAt)).toBe(T0 + 3_600_000);
  });

  it('publishes nothing while sharing is off', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    const report = await serviceFor(A, server, { sharing: false }).service.publish(presence(), [asFriend(B)]);
    expect(report.skipped).toBe('private');
    expect(server.rows.size).toBe(0);
  });

  it('skips friends that are not V3 or have no X25519 key, and blocked friends', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    const legacy = asFriend(B, {
      id: 'legacy',
      peerId: 'peer_031833ce7df0aabbccdd',
      deviceId: undefined,
    });
    const noKey = asFriend(B, { id: 'nokey', x25519PublicKey: undefined });
    const blocked = asFriend(B, { id: 'blocked', connectionState: 'blocked' });
    const report = await serviceFor(A, server).service.publish(presence(), [legacy, noKey, blocked]);
    expect(report.sent).toBe(0);
    expect(server.rows.size).toBe(0);
  });

  it('uses strictly increasing, persisted counters', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    const { service, counters } = serviceFor(A, server);
    const seen: number[] = [];
    for (let i = 0; i < 3; i++) {
      await service.publish(presence(), [asFriend(B)]);
      seen.push(Number([...server.rows.values()][0].counter));
    }
    expect(seen[1]).toBeGreaterThan(seen[0]);
    expect(seen[2]).toBeGreaterThan(seen[1]);
    expect((counters as ReturnType<typeof memoryCounters>).data[`out:${B.deviceId}`]).toBe(seen[2]);
  });

  it('recovers when the server already holds a slightly higher counter', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    // A previous install published with a counter a little ahead of this device's clock.
    await serviceFor(A, server, { now: T0 + 500 }).service.publish(presence(), [asFriend(B)]);
    // Fresh install: counters lost. First attempt is rejected (409), the retry jumps ahead.
    const report = await serviceFor(A, server, { now: T0 }).service.publish(presence({ mood: 'chill' }), [asFriend(B)]);
    expect(report).toMatchObject({ sent: 1, failed: 0 });
  });

  it('reports failure (does not throw) when the server counter is far ahead', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    await serviceFor(A, server, { now: T0 + 60_000 }).service.publish(presence(), [asFriend(B)]);
    const report = await serviceFor(A, server, { now: T0 }).service.publish(presence(), [asFriend(B)]);
    expect(report).toMatchObject({ sent: 0, failed: 1 });
  });

  it('rejects a replayed record with an older counter', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    const a = serviceFor(A, server, { now: T0 }).service;
    const bCounters = memoryCounters();
    const b = serviceFor(B, server, { counters: bCounters }).service;

    await a.publish(presence({ action: 'music' }), [asFriend(B)]);
    const oldRecord = { ...[...server.rows.values()][0] };
    await b.fetchFriendsPresence([asFriend(A)]); // B stores the counter

    await serviceFor(A, server, { now: T0 + 10 }).service.publish(presence({ action: 'garden' }), [asFriend(B)]);
    const fresh = await b.fetchFriendsPresence([asFriend(A)]);
    expect(fresh.presence.get(asFriend(A).id)!.action).toBe('garden');

    // Malicious relay serves the old record again.
    server.rows.set(`${A.deviceId}>${B.deviceId}`, oldRecord);
    const replay = await b.fetchFriendsPresence([asFriend(A)]);
    expect(replay.presence.size).toBe(0);
    expect(replay.rejected.replay).toBe(1);
  });

  it('accepts the same record polled twice (idempotent)', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    await serviceFor(A, server).service.publish(presence(), [asFriend(B)]);
    const b = serviceFor(B, server).service;
    expect((await b.fetchFriendsPresence([asFriend(A)])).presence.size).toBe(1);
    expect((await b.fetchFriendsPresence([asFriend(A)])).presence.size).toBe(1);
  });

  it('rejects tampered ciphertext', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    await serviceFor(A, server).service.publish(presence(), [asFriend(B)]);
    const key = `${A.deviceId}>${B.deviceId}`;
    const row = server.rows.get(key)!;
    const flipped = row.ciphertext.slice(0, -2) + (row.ciphertext.endsWith('00') ? '01' : '00');
    server.rows.set(key, { ...row, ciphertext: flipped });
    const res = await serviceFor(B, server).service.fetchFriendsPresence([asFriend(A)]);
    expect(res.presence.size).toBe(0);
    expect(res.rejected['auth-failed']).toBe(1);
  });

  it('rejects a counter altered on the envelope (counter is authenticated)', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    await serviceFor(A, server).service.publish(presence(), [asFriend(B)]);
    const key = `${A.deviceId}>${B.deviceId}`;
    const row = server.rows.get(key)!;
    server.rows.set(key, { ...row, counter: String(Number(row.counter) + 1) });
    const res = await serviceFor(B, server).service.fetchFriendsPresence([asFriend(A)]);
    expect(res.rejected['auth-failed']).toBe(1);
  });

  it('rejects a reflected record (B\'s own record presented as A\'s)', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    // B publishes to A. A relay copies it into the slot "owner A -> viewer B".
    await serviceFor(B, server).service.publish(presence({ action: 'exercise' }), [asFriend(A)]);
    const bOwn = server.rows.get(`${B.deviceId}>${A.deviceId}`)!;
    server.rows.set(`${A.deviceId}>${B.deviceId}`, { ...bOwn, owner_id: A.deviceId, viewer_id: B.deviceId });
    const res = await serviceFor(B, server).service.fetchFriendsPresence([asFriend(A)]);
    expect(res.presence.size).toBe(0);
    expect(res.rejected['wrong-sender']).toBe(1);
  });

  it('rejects payloads sent to someone else, expired, too long, or from the future', async () => {
    const A = makeUser('a'), B = makeUser('b'), C = makeUser('c');
    const pairKey = derivePairKey(A.priv, B.pub);
    const put = (payloadOverrides: object, counter: number) => {
      const payload = createPayload({
        senderId: A.deviceId, recipientId: B.deviceId, mood: 'happy', action: 'music',
        updatedAt: iso(T0), expiresAt: iso(T0 + 3_600_000), ...payloadOverrides,
      });
      const body = encryptForFriend(payload, pairKey, counter);
      const server = fakeServer();
      server.rows.set(`${A.deviceId}>${B.deviceId}`, {
        owner_id: A.deviceId, viewer_id: B.deviceId, ciphertext: body.ciphertext, nonce: body.nonce,
        counter, expires_at: iso(T0 + 3_600_000), updated_at: iso(T0),
      });
      return serviceFor(B, server).service.fetchFriendsPresence([asFriend(A)]);
    };

    expect((await put({ recipientId: C.deviceId }, 1)).rejected['wrong-recipient']).toBe(1);
    expect((await put({ expiresAt: iso(T0 - 1000) }, 2)).rejected.expired).toBe(1);
    expect((await put({ expiresAt: iso(T0 + 24 * 3_600_000) }, 3)).rejected['too-long']).toBe(1);
    expect((await put({ updatedAt: iso(T0 + 3_600_000) }, 4)).rejected.future).toBe(1);
  });

  it('rejects malformed payloads', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const pairKey = derivePairKey(A.priv, B.pub);
    const server = fakeServer();
    const enc = encryptPayload(JSON.stringify({ version: 1, mood: 'Hello World!', action: 'x' }), pairKey, 1);
    server.rows.set(`${A.deviceId}>${B.deviceId}`, {
      owner_id: A.deviceId, viewer_id: B.deviceId, ciphertext: enc.ciphertext, nonce: enc.nonce,
      counter: 1, expires_at: iso(T0 + 3_600_000), updated_at: iso(T0),
    });
    const res = await serviceFor(B, server).service.fetchFriendsPresence([asFriend(A)]);
    expect(res.rejected['bad-payload']).toBe(1);
  });

  it('ignores records from people who are not eligible friends', async () => {
    const A = makeUser('a'), B = makeUser('b'), Stranger = makeUser('d');
    const server = fakeServer();
    await serviceFor(Stranger, server).service.publish(presence(), [asFriend(B)]);
    const res = await serviceFor(B, server).service.fetchFriendsPresence([asFriend(A)]);
    expect(res.presence.size).toBe(0);
    expect(Object.keys(res.rejected)).toHaveLength(0);
  });

  it('withdraw tells friends "home, no mood" even with sharing off', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    await serviceFor(A, server).service.publish(presence(), [asFriend(B)]);
    await serviceFor(A, server, { sharing: false, now: T0 + 10 }).service.withdraw([asFriend(B)]);
    const res = await serviceFor(B, server).service.fetchFriendsPresence([asFriend(A)]);
    const p = res.presence.get(asFriend(A).id)!;
    expect(p.mood).toBe('');
    expect(p.action).toBe('home');
    expect(Date.parse(p.expiresAt)).toBeLessThanOrEqual(T0 + 70_000);
  });

  it('does not publish presence that is about to expire', async () => {
    const A = makeUser('a'), B = makeUser('b');
    const server = fakeServer();
    const report = await serviceFor(A, server).service.publish(presence({ expiresAt: iso(T0 + 1000) }), [asFriend(B)]);
    expect(report.skipped).toBe('expired');
  });
});