import type { Friend } from '@/types/friends';

import type { GridPoint } from '../CityCoordinates';
import type { CityResident } from '../CityTypes';
import { isValidAction, isValidMood } from './cityActivities';
import { createCurrentResident, getResidentPosition } from './cityResidents';

export type CityMe = {
  id: string;
  name: string;
  avatarSeed?: string;
};

/** Anything with the FriendPresence shape (friend presence or the user's own). */
export type PresenceLike = { mood: string; action: string; expiresAt: string };

/** Where a resident stands while their (unexpired) activity is active. 'home' has no spot. */
export const ACTIVITY_SPOTS: Record<string, GridPoint> = {
  exercise: { col: 25, row: 6.8 }, // in front of the gym
  music: { col: 27, row: 19.8 }, // in front of the Music Center
  garden: { col: 5.5, row: 18 }, // inside the garden
  hangout: { col: 15.5, row: 12 }, // Aloha Square
};

const CROWD_OFFSETS: [number, number][] = [
  [0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0.7, 0.7], [-0.7, 0.7], [0, -0.7], [0.7, -0.7], [-0.7, -0.7],
];

function isValidIndex(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0;
}

/** Returns validated, unexpired presence, or null. Unknown mood/action ids are dropped. */
function activePresence(p: PresenceLike | null | undefined, now: number) {
  if (!p) return null;
  const expires = Date.parse(p.expiresAt);
  if (!Number.isFinite(expires) || expires <= now) return null;
  return {
    mood: isValidMood(p.mood) ? p.mood : undefined,
    action: isValidAction(p.action) ? p.action : undefined,
  };
}

/**
 * Builds the list of Blobtars to render. Pure and deterministic: no storage, no networking.
 * - hidden and blocked friends are never shown
 * - stale presence is never shown as current
 * - existing houseIndex values are preserved; duplicates get a free index
 */
export function buildResidents({
  me,
  mePresence,
  friends,
  now = Date.now(),
}: {
  me: CityMe;
  mePresence?: PresenceLike | null;
  friends: Friend[];
  now?: number;
}): CityResident[] {
  const crowd = new Map<string, number>();
  const place = (base: GridPoint): GridPoint => {
    const key = `${base.col},${base.row}`;
    const k = crowd.get(key) ?? 0;
    crowd.set(key, k + 1);
    const ring = Math.floor(k / CROWD_OFFSETS.length);
    const [dc, dr] = CROWD_OFFSETS[k % CROWD_OFFSETS.length];
    return { col: base.col + dc + ring * 0.35, row: base.row + dr + ring * 0.35 };
  };

  const meResident = createCurrentResident(me.id, me.name, me.avatarSeed);
  const myPresence = activePresence(mePresence, now);
  const mySpot = myPresence?.action ? ACTIVITY_SPOTS[myPresence.action] : undefined;
  const out: CityResident[] = [
    {
      ...meResident,
      position: place(mySpot ?? meResident.position),
      mood: myPresence?.mood,
      action: myPresence?.action,
    },
  ];

  const visible = friends.filter((f) => !f.hidden && f.connectionState !== 'blocked' && f.id !== me.id);

  // Stable house indexes.
  const used = new Set<number>();
  const houseOf = new Map<string, number>();
  visible.forEach((f) => {
    if (isValidIndex(f.houseIndex) && !used.has(f.houseIndex)) {
      used.add(f.houseIndex);
      houseOf.set(f.id, f.houseIndex);
    }
  });
  let next = 0;
  visible.forEach((f) => {
    if (houseOf.has(f.id)) return;
    while (used.has(next)) next++;
    used.add(next);
    houseOf.set(f.id, next);
  });

  visible.forEach((f, i) => {
    const presence = activePresence(f.presence, now);
    const houseIndex = houseOf.get(f.id)!;
    const spot = presence?.action ? ACTIVITY_SPOTS[presence.action] : undefined;
    const base = spot ?? getResidentPosition(houseIndex, i);

    out.push({
      id: f.id,
      name: f.name,
      avatarSeed: f.avatarSeed?.trim() || f.name.trim() || 'Aloha',
      position: place(base),
      isCurrentUser: false,
      mood: presence?.mood,
      action: presence?.action,
      online: f.status === 'online',
      houseIndex,
    });
  });

  return out;
}