import { describe, expect, it } from 'vitest';

import type { Friend } from '@/types/friends';
import { ACTIVITY_SPOTS, buildResidents } from './cityPlacement';
import { PLAYER_HOME_POSITION } from './cityResidents';

const NOW = Date.parse('2026-12-16T12:00:00Z');
const FUTURE = '2026-12-16T13:00:00Z';
const PAST = '2026-12-16T11:00:00Z';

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

  it('moves the current user to the landmark of an active activity', () => {
    const r = buildResidents({
      me, friends: [], now: NOW,
      mePresence: { mood: 'happy', action: 'music', expiresAt: FUTURE },
    });
    expect(r[0].position).toEqual(ACTIVITY_SPOTS.music);
    expect(r[0].mood).toBe('happy');
    expect(r[0].action).toBe('music');
  });

  it('keeps the current user at home for the home activity or expired presence', () => {
    const home = buildResidents({ me, friends: [], now: NOW, mePresence: { mood: '', action: 'home', expiresAt: FUTURE } });
    expect(home[0].position).toEqual(PLAYER_HOME_POSITION);
    expect(home[0].mood).toBeUndefined();

    const expired = buildResidents({ me, friends: [], now: NOW, mePresence: { mood: 'happy', action: 'music', expiresAt: PAST } });
    expect(expired[0].position).toEqual(PLAYER_HOME_POSITION);
    expect(expired[0].mood).toBeUndefined();
  });

  it('drops unknown mood and action ids', () => {
    const r = buildResidents({
      me, friends: [], now: NOW,
      mePresence: { mood: 'furious', action: 'skydiving', expiresAt: FUTURE },
    });
    expect(r[0].mood).toBeUndefined();
    expect(r[0].action).toBeUndefined();
    expect(r[0].position).toEqual(PLAYER_HOME_POSITION);
  });

  it('never shows hidden or blocked friends', () => {
    const r = buildResidents({
      me, now: NOW,
      friends: [friend('a', { hidden: true }), friend('b', { connectionState: 'blocked' }), friend('c')],
    });
    expect(r.map((x) => x.id)).toEqual(['me', 'c']);
  });

  it('ignores expired friend presence and uses active presence', () => {
    const stale = { mood: 'happy', action: 'exercise', expiresAt: PAST };
    const fresh = { mood: 'happy', action: 'exercise', expiresAt: FUTURE };
    const r = buildResidents({
      me, now: NOW,
      friends: [friend('stale', { presence: stale }), friend('fresh', { presence: fresh })],
    });
    expect(r.find((x) => x.id === 'stale')!.mood).toBeUndefined();
    const f = r.find((x) => x.id === 'fresh')!;
    expect(f.mood).toBe('happy');
    expect(f.position.col).toBeCloseTo(ACTIVITY_SPOTS.exercise.col, 0);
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

  it('spreads residents gathered at the same spot, including the current user', () => {
    const p = { mood: 'happy', action: 'hangout', expiresAt: FUTURE };
    const r = buildResidents({
      me, now: NOW, mePresence: p,
      friends: [friend('a', { presence: p }), friend('b', { presence: p })],
    });
    const keys = new Set(r.map((x) => `${x.position.col},${x.position.row}`));
    expect(keys.size).toBe(3);
  });
});