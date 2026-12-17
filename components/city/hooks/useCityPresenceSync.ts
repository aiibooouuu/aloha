import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

import type { Friend, FriendPresence } from '@/types/friends';
import type { LocalPresence } from '@/storage/cityPresence';
import { createCityPresenceRuntime } from '@/services/cityPresenceRuntime';
import { isPresenceEligible } from '@/services/cityPresenceProtocol';

const POLL_MS = 30_000;
const PUBLISH_DEBOUNCE_MS = 400;

type Args = {
  friends: Friend[];
  local: LocalPresence | null;
  sharing: boolean;
  /** Both local presence and the sharing flag have been loaded. */
  ready: boolean;
};

/**
 * Publishes the user's presence to friends (encrypted) and polls friends' presence.
 * - never publishes before local state has loaded, or while sharing is off
 * - publishes on change (debounced), not on every render
 * - polls every 30s only while the City tab is focused and the app is active
 * - remote presence lives in memory only
 */
export function useCityPresenceSync({ friends, local, sharing, ready }: Args) {
  const serviceRef = useRef<ReturnType<typeof createCityPresenceRuntime> | null>(null);
  if (!serviceRef.current) serviceRef.current = createCityPresenceRuntime();
  const service = serviceRef.current;

  const [remote, setRemote] = useState<Record<string, FriendPresence>>({});
  const [error, setError] = useState<string | null>(null);

  const friendsRef = useRef(friends);
  friendsRef.current = friends;
  const localRef = useRef(local);
  localRef.current = local;

  const friendKey = useMemo(
    () =>
      friends
        .filter(isPresenceEligible)
        .map((f) => `${f.peerId}:${f.x25519PublicKey}`)
        .sort()
        .join('|'),
    [friends],
  );
  const localKey = local ? `${local.updatedAt}|${local.expiresAt}` : 'none';

  /* ------------------------------- receive -------------------------------- */

  const refresh = useCallback(async () => {
    try {
      const { presence } = await service.fetchFriendsPresence(friendsRef.current);
      setRemote(Object.fromEntries(presence));
      setError(null);
    } catch {
      // Offline or server error: keep what we have; entries expire on their own.
      setError('offline');
    }
  }, [service]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') void refresh();
      }, POLL_MS);
      return () => clearInterval(timer);
      // friendKey: re-fetch immediately when the set of friends changes
    }, [refresh, friendKey]),
  );

  /* ------------------------------- publish -------------------------------- */

  const lastSent = useRef<{ local: string; sharing: boolean } | null>(null);

  useEffect(() => {
    if (!ready) return;

    const timer = setTimeout(() => {
      const previous = lastSent.current;
      lastSent.current = { local: localKey, sharing };

      void (async () => {
        try {
          const current = localRef.current;
          if (!sharing) {
            // Sharing was just turned off: tell friends we are back home, then stay silent.
            if (previous?.sharing) await service.withdraw(friendsRef.current);
            return;
          }
          if (current) {
            await service.publish(current, friendsRef.current);
          } else if (previous && previous.local !== 'none') {
            // Presence was reset or expired: clear what friends currently see.
            await service.withdraw(friendsRef.current);
          }
        } catch {
          setError('offline');
        }
      })();
    }, PUBLISH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [ready, localKey, sharing, friendKey, service]);

  return { remote, error, refresh };
}