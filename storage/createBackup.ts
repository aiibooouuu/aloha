/**
 * Local City presence storage: the user's own mood/activity, the sharing preference, and
 * monotonic presence counters. Holds no private keys, no pair keys and no remote presence.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { isValidAction, isValidMood } from '@/components/city/data/cityActivities';
import type { CounterStore } from '@/services/cityPresenceProtocol';



import { createBackupPayload } from '@/storage/backupPayload';
import { validateBackupPayload } from '@/storage/backupValidation';
import type { BackupPayload } from '@/types/backup';

const PRESENCE_KEY = '@aloha/city/localPresence';
const SHARING_KEY = '@aloha/city/presenceSharing';
const COUNTERS_KEY = '@aloha/city/presenceCounters';

/** Presence resets (Blobtar returns home) after this long without an update. */
export const LOCAL_PRESENCE_TTL_MS = 4 * 60 * 60 * 1000;

export type LocalPresence = {
  /** '' means no mood selected. */
  mood: string;
  action: string;
  updatedAt: string;
  expiresAt: string;
};

/* ------------------------------ own presence ----------------------------- */

export async function loadLocalPresence(now = Date.now()): Promise<LocalPresence | null> {
  try {
    const raw = await AsyncStorage.getItem(PRESENCE_KEY);
    if (!raw) return null;

    const p = JSON.parse(raw) as Partial<LocalPresence>;
    const expires = typeof p.expiresAt === 'string' ? Date.parse(p.expiresAt) : NaN;

    const valid =
      typeof p.mood === 'string' &&
      (p.mood === '' || isValidMood(p.mood)) &&
      isValidAction(p.action) &&
      typeof p.updatedAt === 'string' &&
      Number.isFinite(expires);

    if (!valid || expires <= now) {
      await AsyncStorage.removeItem(PRESENCE_KEY);
      return null;
    }
    return p as LocalPresence;
  } catch {
    return null;
  }
}

export async function saveLocalPresence(
  value: { mood: string; action: string },
  now = Date.now(),
): Promise<LocalPresence> {
  const presence: LocalPresence = {
    mood: value.mood === '' || isValidMood(value.mood) ? value.mood : '',
    action: isValidAction(value.action) ? value.action : 'home',
    updatedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + LOCAL_PRESENCE_TTL_MS).toISOString(),
  };
  await AsyncStorage.setItem(PRESENCE_KEY, JSON.stringify(presence));
  return presence;
}

export async function clearLocalPresence(): Promise<void> {
  await AsyncStorage.removeItem(PRESENCE_KEY);
}

/* ------------------------------- sharing flag ---------------------------- */

/** Whether presence may be published to friends. Defaults to true. The publisher enforces it. */
export async function loadPresenceSharing(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(SHARING_KEY)) !== 'false';
  } catch {
    return true;
  }
}

export async function savePresenceSharing(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(SHARING_KEY, enabled ? 'true' : 'false');
}

/* ----------------------------- presence counters ------------------------- */

/**
 * Persistent monotonic counters ("out:<deviceId>" for sent, "in:<deviceId>" for received).
 * Writes are serialised so concurrent updates cannot lose a value, and values only ever increase.
 */
export function createAsyncStorageCounterStore(): CounterStore {
  let cache: Record<string, number> | null = null;
  let chain: Promise<unknown> = Promise.resolve();

  const load = async () => {
    if (cache) return cache;
    const loaded: Record<string, number> = {};
    try {
      const raw = await AsyncStorage.getItem(COUNTERS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) loaded[k] = v;
        }
      }
    } catch {
      // Unreadable counters: start empty. Outgoing counters are time-based so they still increase.
    }
    cache = loaded;
    return cache;
  };

  const enqueue = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = chain.then(fn, fn);
    chain = run.catch(() => undefined);
    return run;
  };

  return {
    get: (key) => enqueue(async () => (await load())[key] ?? 0),
    set: (key, value) =>
      enqueue(async () => {
        const counters = await load();
        if (value > (counters[key] ?? 0)) {
          counters[key] = value;
          await AsyncStorage.setItem(COUNTERS_KEY, JSON.stringify(counters));
        }
      }),
  };
}

/**
 * Creates and validates the complete Aloha backup payload.
 *
 * This function does not encrypt or sign the payload.
 * Encryption and signing are handled by backupManager.ts.
 */
export async function createValidatedBackupPayload(): Promise<BackupPayload> {
  const payload = await createBackupPayload();

  if (!validateBackupPayload(payload)) {
    throw new Error(
      'Backup validation failed. The generated backup does not match the expected schema.',
    );
  }

  return payload;
}