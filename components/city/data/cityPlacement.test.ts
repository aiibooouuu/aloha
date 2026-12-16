import { describe, expect, it } from 'vitest';

import type { Friend } from '@/types/friends';
import { ACTIVITY_SPOTS, buildResidents } from './cityPlacement';
import { PLAYER_HOME_POSITION } from './cityResidents';

const NOW = Date.parse('2026-12-16T12:00:00Z');

function friend(id: string, extra: Partial<Friend> = {}): Friend {
  return {
    id, name: id, avatarUri: null, peerId: `peer-${id}`, identityPublicKey: 'k',
    status: 'online', activity: '', lastSeenAt: null, connectionState: 'connected',
    safetyNumber: null, safetyNumberVerified: false, addedAt: '', updatedAt: '', ...extra,
  };
}
const me = { id: 'me', name: 'Me' };

describe('buildResidents', () => {
  it('places the current user at home', () => {
    const r = buildResidents({ me, friends: [], now: NOW });
    expect(r).toHaveLength(1);
    expect(r[0].isCurrentUser).toBe(true);
    expect(r[0].position).toEqual(PLAYER_HOME_POSITION);
  });

  it('never shows hidden or blocked friends', () => {
    const r = buildResidents({
      me, now: NOW,
      friends: [friend('a', { hidden: true }), friend('b', { connectionState: 'blocked' }), friend('c')],
    });
    expect(r.map((x) => x.id)).toEqual(['me', 'c']);
  });

  it('ignores expired presence and uses active presence', () => {
    const stale = { mood: 'happy', action: 'exercise', expiresAt: '2026-12-16T11:00:00Z' };
    const fresh = { mood: 'happy', action: 'exercise', expiresAt: '2026-12-16T13:00:00Z' };
    const r = buildResidents({
      me, now: NOW,
      friends: [friend('stale', { presence: stale }), friend('fresh', { presence: fresh })],
    });
    expect(r.find((x) => x.id === 'stale')!.mood).toBeUndefined();
    const f = r.find((x) => x.id === 'fresh')!;
    expect(f.mood).toBe('happy');
    expect(f.position).toEqual(ACTIVITY_SPOTS.exercise);
  });

  it('keeps houseIndex and fixes duplicates', () => {
    const r = buildResidents({
      me, now: NOW,
      friends: [friend('a', { houseIndex: 2 }), friend('b', { houseIndex: 2 })],
    });
    const idx = r.filter((x) => !x.isCurrentUser).map((x) => x.houseIndex);
    expect(idx[0]).toBe(2);
    expect(new Set(idx).size).toBe(2);
  });

  it('spreads friends gathered at the same spot', () => {
    const p = { mood: 'happy', action: 'hangout', expiresAt: '2026-12-16T13:00:00Z' };
    const r = buildResidents({
      me, now: NOW,
      friends: [friend('a', { presence: p }), friend('b', { presence: p })],
    });
    const [a, b] = r.filter((x) => !x.isCurrentUser);
    expect(a.position).not.toEqual(b.position);
  });
});