import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import {
  clearLocalPresence,
  loadLocalPresence,
  loadPresenceSharing,
  saveLocalPresence,
  savePresenceSharing,
  type LocalPresence,
} from '@/storage/cityPresence';

import { DEFAULT_ACTION } from '../data/cityActivities';

/**
 * The current user's own mood, activity and sharing preference.
 * Persisted locally, restored on focus, and reset automatically when it expires.
 * `ready` becomes true once both values have been loaded (publishing must wait for it).
 */
export function useCityPresence() {
  const [presence, setPresence] = useState<LocalPresence | null>(null);
  const [sharing, setSharingState] = useState(true);
  const [ready, setReady] = useState(false);
  const ref = useRef<LocalPresence | null>(null);
  ref.current = presence;

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([loadLocalPresence(), loadPresenceSharing()])
        .then(([p, s]) => {
          if (!alive) return;
          setPresence(p);
          setSharingState(s);
          setReady(true);
        })
        .catch(() => alive && setReady(true));
      return () => {
        alive = false;
      };
    }, []),
  );

  // Reset when the stored presence expires.
  useEffect(() => {
    if (!presence) return;
    const ms = Math.max(0, Date.parse(presence.expiresAt) - Date.now());
    const timer = setTimeout(() => {
      setPresence(null);
      void clearLocalPresence();
    }, ms);
    return () => clearTimeout(timer);
  }, [presence]);

  const update = useCallback(async (mood: string, action: string) => {
    const next = await saveLocalPresence({ mood, action });
    setPresence(next);
  }, []);

  /** Tapping the selected mood again clears it. */
  const setMood = useCallback(
    (id: string) => {
      const current = ref.current;
      return update(current?.mood === id ? '' : id, current?.action ?? DEFAULT_ACTION);
    },
    [update],
  );

  /** Tapping the selected activity again returns home. */
  const setAction = useCallback(
    (id: string) => {
      const current = ref.current;
      return update(current?.mood ?? '', current?.action === id ? DEFAULT_ACTION : id);
    },
    [update],
  );

  const reset = useCallback(async () => {
    await clearLocalPresence();
    setPresence(null);
  }, []);

  const setSharing = useCallback(async (enabled: boolean) => {
    await savePresenceSharing(enabled);
    setSharingState(enabled);
  }, []);

  return { presence, sharing, ready, setMood, setAction, reset, setSharing };
}