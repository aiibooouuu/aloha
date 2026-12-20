
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import {
  clearLocalPresence,
  loadLocalPresence,
  loadPresenceSharing,
  saveLocalPresence,
  savePresenceSharing,
  type LocalPresence,
} from '@/services/cityPresence';

import { DEFAULT_ACTION } from '../data/cityActivities';

export function useCityPresence() {
  const [presence, setPresence] = useState<LocalPresence | null>(null);
  const [sharing, setSharingState] = useState(false);
  const [ready, setReady] = useState(false);

  const ref = useRef<LocalPresence | null>(null);
  ref.current = presence;

  useFocusEffect(
    useCallback(() => {
      let alive = true;

      setReady(false);
      setSharingState(false);

      Promise.all([
        loadLocalPresence(),
        loadPresenceSharing(),
      ])
        .then(([savedPresence, savedSharing]) => {
          if (!alive) return;

          setPresence(savedPresence);
          setSharingState(savedSharing);
          setReady(true);
        })
        .catch((error) => {
          if (!alive) return;

          // Fail closed: never enable publishing when privacy settings
          // could not be read.
          console.error('Could not load City presence settings:', error);
          setSharingState(false);
          setReady(false);
        });

      return () => {
        alive = false;
      };
    }, []),
  );

  // Reset when the stored presence expires.
  useEffect(() => {
    if (!presence) return;

    const expiry = Date.parse(presence.expiresAt);
    if (!Number.isFinite(expiry)) {
      setPresence(null);
      void clearLocalPresence();
      return;
    }

    const ms = Math.max(0, expiry - Date.now());

    const timer = setTimeout(() => {
      setPresence(null);
      void clearLocalPresence();
    }, ms);

    return () => clearTimeout(timer);
  }, [presence]);

  const update = useCallback(
    async (mood: string, action: string) => {
      if (!ready) return;

      const next = await saveLocalPresence({ mood, action });
      setPresence(next);
    },
    [ready],
  );

  const setMood = useCallback(
    (id: string) => {
      if (!ready) return Promise.resolve();

      const current = ref.current;

      return update(
        current?.mood === id ? '' : id,
        current?.action ?? DEFAULT_ACTION,
      );
    },
    [ready, update],
  );

  const setAction = useCallback(
    (id: string) => {
      if (!ready) return Promise.resolve();

      const current = ref.current;

      return update(
        current?.mood ?? '',
        current?.action === id ? DEFAULT_ACTION : id,
      );
    },
    [ready, update],
  );

  const reset = useCallback(async () => {
    if (!ready) return;

    await clearLocalPresence();
    setPresence(null);
  }, [ready]);

  const setSharing = useCallback(async (enabled: boolean) => {
    if (!ready) return;

    // Persist first. Do not update the UI if persistence fails.
    await savePresenceSharing(enabled);
    setSharingState(enabled);
  }, [ready]);

  return {
    presence,
    sharing,
    ready,
    setMood,
    setAction,
    reset,
    setSharing,
  };
}
