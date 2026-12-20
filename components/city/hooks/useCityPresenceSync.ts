
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

import type { Friend, FriendPresence } from '@/types/friends';
import type { LocalPresence } from '@/services/cityPresence';
import { createCityPresenceRuntime } from '@/services/cityPresenceRuntime';
import { isPresenceEligible } from '@/services/cityPresenceProtocol';

const POLL_MS = 30_000;
const PUBLISH_DEBOUNCE_MS = 400;
const RETRY_MS = 5_000;
const REMOTE_EXPIRY_CHECK_MS = 5_000;

type Args = {
  friends: Friend[];
  local: LocalPresence | null;
  sharing: boolean;
  ready: boolean;
};

type SentState = {
  local: string;
  sharing: boolean;
  friends: string;
};

export function useCityPresenceSync({
  friends,
  local,
  sharing,
  ready,
}: Args) {
  const serviceRef = useRef<ReturnType<typeof createCityPresenceRuntime> | null>(null);

  if (!serviceRef.current) {
    serviceRef.current = createCityPresenceRuntime();
  }

  const service = serviceRef.current;

  const [remote, setRemote] = useState<Record<string, FriendPresence>>({});
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [appActive, setAppActive] = useState(
    AppState.currentState === 'active',
  );
  const [retryTick, setRetryTick] = useState(0);

  const friendsRef = useRef(friends);
  const localRef = useRef(local);
  const sharingRef = useRef(sharing);
  const readyRef = useRef(ready);
  const focusedRef = useRef(false);
  const appActiveRef = useRef(AppState.currentState === 'active');

  friendsRef.current = friends;
  localRef.current = local;
  sharingRef.current = sharing;
  readyRef.current = ready;

  const friendKey = useMemo(
    () =>
      friends
        .filter(isPresenceEligible)
        .map((friend) => `${friend.peerId}:${friend.x25519PublicKey}`)
        .sort()
        .join('|'),
    [friends],
  );

  const localKey = local
    ? `${local.updatedAt}|${local.expiresAt}`
    : 'none';

  /* ------------------------------- lifecycle ------------------------------ */

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      setFocused(true);

      return () => {
        focusedRef.current = false;
        setFocused(false);
      };
    }, []),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      const active = state === 'active';

      appActiveRef.current = active;
      setAppActive(active);
    });

    return () => subscription.remove();
  }, []);

  /* -------------------------------- receive ------------------------------- */


  const refresh = useCallback(async () => {
    if (!focusedRef.current || !appActiveRef.current) return;

    try {
      const result = await service.fetchFriendsPresence(friendsRef.current);

      console.log('[CityPresence] Fetch completed', {
        friends: friendsRef.current.length,
        eligibleFriends: friendsRef.current.filter(isPresenceEligible).length,
        received: result.presence.size,
        rejected: result.rejected,
        entries: Array.from(result.presence.entries()).map(([id, value]) => ({
          friendId: id,
          mood: value.mood,
          action: value.action,
          expiresAt: value.expiresAt,
          counter: value.counter,
        })),
      });

      if (!focusedRef.current || !appActiveRef.current) return;

      setRemote(Object.fromEntries(result.presence));
      setError(null);
    } catch (error) {
      console.error('[CityPresence] Fetch failed:', error);
      setError('offline');
    }
  }, [service]);


    // Automatically fetch friends' presence while the City screen is active.
    useEffect(() => {
      if (!ready || !focused || !appActive) return;

      // Fetch immediately when the screen becomes active.
      void refresh();

      // Continue polling every 30 seconds.
      const timer = setInterval(() => {
        void refresh();
      }, POLL_MS);

      return () => clearInterval(timer);
    }, [ready, focused, appActive, refresh]);

  // Remove remote presence when its authenticated expiry is reached.
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();

      setRemote((current) => {
        let changed = false;
        const next: Record<string, FriendPresence> = {};

        for (const [id, presence] of Object.entries(current)) {
          const expiry = Date.parse(presence.expiresAt);

          if (Number.isFinite(expiry) && expiry > now) {
            next[id] = presence;
          } else {
            changed = true;
          }
        }

        return changed ? next : current;
      });
    }, REMOTE_EXPIRY_CHECK_MS);

    return () => clearInterval(timer);
  }, []);

  /* ------------------------------- publishing ---------------------------- */

  const lastSent = useRef<SentState | null>(null);

  // All publish and withdraw operations share one queue.
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  // Retry timer is kept separate from the debounce timer.
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleRetry = useCallback(() => {
    if (retryTimerRef.current) return;

    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      setRetryTick((value) => value + 1);
    }, RETRY_MS);
  }, []);

  useEffect(() => {
    if (!ready || !focused || !appActive) return;

    const timer = setTimeout(() => {
      const run = async () => {
        // Read the latest state when this queued operation starts.
        // This prevents older queued operations from publishing stale state.
        if (
          !readyRef.current ||
          !focusedRef.current ||
          !appActiveRef.current
        ) {
          return;
        }

        const currentLocal = localRef.current;
        const currentSharing = sharingRef.current;

        const currentLocalKey = currentLocal
          ? `${currentLocal.updatedAt}|${currentLocal.expiresAt}`
          : 'none';

        const desired: SentState = {
          local: currentLocalKey,
          sharing: currentSharing,
          friends: friendKey,
        };

        const previous = lastSent.current;

        // Nothing has changed since the last successful operation.
        if (
          previous &&
          previous.local === desired.local &&
          previous.sharing === desired.sharing &&
          previous.friends === desired.friends
        ) {
          return;
        }

        try {
          if (!currentSharing) {
            if (previous?.sharing) {
              const report = await service.withdraw(friendsRef.current);

              if (report.failed > 0 || report.skipped === 'no-identity') {
                scheduleRetry();
                return;
              }
            }

            lastSent.current = desired;
            setError(null);
            return;
          }
          console.log(
            '[CityPresence] Recipient diagnostics:',
            friendsRef.current.map((friend) => ({
              id: friend.id,
              name: friend.name,
              peerId: friend.peerId,
              peerIdValid: /^aloha_[0-9a-f]{32}$/i.test(friend.peerId),
              publicKeyPresent: Boolean(friend.x25519PublicKey),
              publicKeyLength: friend.x25519PublicKey?.length ?? 0,
              publicKeyValid: /^[0-9a-f]{64}$/i.test(friend.x25519PublicKey ?? ''),
              connectionState: friend.connectionState,
              eligible: isPresenceEligible(friend),
            })),
          );
          if (currentLocal) {
            const report = await service.publish(
              currentLocal,
              friendsRef.current,
            );
            console.log('[CityPresence] Publish report:', report);
            if (
              report.failed > 0 ||
              report.skipped === 'no-identity' ||
              report.skipped === 'private'
            ) {
              scheduleRetry();
              return;
            }

            lastSent.current = desired;
            setError(null);
            return;
          }

          // No current presence: withdraw only if we previously published one.
          if (previous && previous.local !== 'none' && previous.sharing) {
            const report = await service.withdraw(friendsRef.current);

            if (report.failed > 0 || report.skipped === 'no-identity') {
              scheduleRetry();
              return;
            }
          }

          lastSent.current = desired;
          setError(null);
        } catch {
          setError('offline');
          scheduleRetry();
        }
      };

      // Serialize operations so publish and withdrawal cannot overlap.
      queueRef.current = queueRef.current
        .catch(() => undefined)
        .then(run);
    }, PUBLISH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [
    ready,
    focused,
    appActive,
    localKey,
    sharing,
    friendKey,
    retryTick,
    service,
    scheduleRetry,
  ]);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, []);

  return { remote, error, refresh };
}
