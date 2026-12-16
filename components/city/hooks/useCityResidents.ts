import { useEffect, useMemo, useState } from 'react';

import type { Friend } from '@/types/friends';

import { buildResidents, type CityMe } from '../data/cityPlacement';

/**
 * Builds the Blobtars to render from the current friends list.
 * Friends come from useFriendsManagement so the map and the panel never disagree.
 * Re-evaluates every 30s so expired presence disappears on its own.
 */
export function useCityResidents(me: CityMe | null, friends: Friend[]) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const residents = useMemo(
    () => (me ? buildResidents({ me, friends, now }) : []),
    [me, friends, now],
  );

  return { residents };
}