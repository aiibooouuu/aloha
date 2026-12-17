import { useEffect, useMemo, useState } from 'react';

import type { Friend } from '@/types/friends';

import { buildResidents, type CityMe, type PresenceLike } from '../data/cityPlacement';

/**
 * Builds the Blobtars to render from the friends list and the user's own presence.
 * Re-evaluates every 30s so expired presence disappears on its own.
 */
export function useCityResidents(
  me: CityMe | null,
  friends: Friend[],
  mePresence?: PresenceLike | null,
) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const residents = useMemo(
    () => (me ? buildResidents({ me, mePresence, friends, now }) : []),
    [me, mePresence, friends, now],
  );

  return { residents };
}