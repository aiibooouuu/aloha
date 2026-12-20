import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ThemeMode } from '@/constants/theme';
import type { HomeMode, DailyRecord } from '@/types/home';
/**
 * Aloha Storage Keys
 *
 * Centralized keys for all locally persisted application data.
 *
 * Keep storage keys in one place so they can be reused by
 * the storage layer, backup/export system, and future migrations.
 */
export const STORAGE_KEYS = {
profile: '@aloha/profile',

homeItems: '@aloha/home-items',
workItems: '@aloha/work-items',
homeMode: '@aloha/home-mode',
homeQuoteDate: '@aloha/home-quote-date',

home: '@aloha/home',
work: '@aloha/work',

calendar: '@aloha/calendar',
diary: '@aloha/diary',

score: '@aloha/score',
streak: '@aloha/streak',

settings: '@aloha/settings',

identity: '@aloha/identity',
identityV3: '@aloha/identity-v3',
backup: '@aloha/backup',

dailyHistory: '@aloha/daily-history',

friends: '@aloha/friends',
themeMode: '@aloha:themeMode',
seasonalTheme: '@aloha:seasonalTheme',
} as const;

export type StorageKey =
(typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

export async function getStorageItem<T>(
key: StorageKey,
): Promise<T | null> {
try {
    const value = await AsyncStorage.getItem(key);
    if (value === null) return null;
    return JSON.parse(value) as T;
} catch (error) {
    console.error(`Failed to read AsyncStorage key: ${key}`, error);
    return null;
}
}

export async function setStorageItem<T>(
key: StorageKey,
value: T,
): Promise<void> {
try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
} catch (error) {
    console.error(`Failed to write AsyncStorage key: ${key}`, error);
}
}

export async function removeStorageItem(key: StorageKey): Promise<void> {
try {
    await AsyncStorage.removeItem(key);
} catch (error) {
    console.error(`Failed to remove AsyncStorage key: ${key}`, error);
}
}

export async function hasStorageItem(key: StorageKey): Promise<boolean> {
try {
    const value = await AsyncStorage.getItem(key);
    return value !== null;
} catch (error) {
    console.error(`Failed to check AsyncStorage key: ${key}`, error);
    return false;
}
}

export function getLocalDateKey(date = new Date()): string {
return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
].join('-');
}

export function getDateDifference(
fromDate: string,
toDate: string,
): number {
const from = new Date(`${fromDate}T00:00:00`);
const to = new Date(`${toDate}T00:00:00`);

return Math.round(
    (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24),
);
}

export async function getDailyHistory(): Promise<DailyRecord[]> {
return (
    (await getStorageItem<DailyRecord[]>(
    STORAGE_KEYS.dailyHistory,
    )) ?? []
);
}

/**
 * Restores daily history from a validated backup.
 *
 * Preserves original dates, checklist items and scores.
 * Replaces the existing daily history.
 *
 * Unlike setStorageItem(), this function propagates
 * storage errors so restoration cannot silently fail.
 */
export async function restoreDailyHistory(
history: DailyRecord[],
): Promise<void> {
if (!Array.isArray(history)) {
    throw new Error('Invalid backup daily history.');
}

const validWeights = ['quick', 'standard', 'major'];

const dates = new Set<string>();

for (const record of history) {
    if (
    !record ||
    typeof record.date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(record.date) ||
    Number.isNaN(Date.parse(`${record.date}T00:00:00Z`)) ||
    typeof record.startedAt !== 'string' ||
    Number.isNaN(Date.parse(record.startedAt)) ||
    !Array.isArray(record.homeItems) ||
    !Array.isArray(record.workItems) ||
    !Number.isFinite(record.homeScore) ||
    !Number.isFinite(record.workScore) ||
    !Number.isFinite(record.compositeScore) ||
    (
        record.completedAt !== null &&
        (
        typeof record.completedAt !== 'string' ||
        Number.isNaN(Date.parse(record.completedAt))
        )
    )
    ) {
    throw new Error('Invalid daily record in backup.');
    }

    if (dates.has(record.date)) {
    throw new Error('Duplicate daily history date in backup.');
    }

    dates.add(record.date);

    for (const item of [...record.homeItems, ...record.workItems]) {
    if (
        !item ||
        typeof item.id !== 'string' ||
        !item.id.trim() ||
        typeof item.title !== 'string' ||
        typeof item.completed !== 'boolean' ||
        !validWeights.includes(item.weight)
    ) {
        throw new Error('Invalid checklist item in daily history.');
    }
    }
}

await AsyncStorage.setItem(
    STORAGE_KEYS.dailyHistory,
    JSON.stringify(history),
);
}

export async function getDailyRecord(
date: string,
): Promise<DailyRecord | null> {
const history = await getDailyHistory();
return history.find((entry) => entry.date === date) ?? null;
}

export async function saveDailyRecord(
record: DailyRecord,
): Promise<void> {
const history = await getDailyHistory();
const existingIndex = history.findIndex(
    (entry) => entry.date === record.date,
);

if (existingIndex >= 0) {
    const updatedHistory = [...history];
    updatedHistory[existingIndex] = record;

    await setStorageItem(
    STORAGE_KEYS.dailyHistory,
    updatedHistory,
    );
    return;
}

await setStorageItem(
    STORAGE_KEYS.dailyHistory,
    [...history, record],
);
}

export async function getSortedDailyHistory(): Promise<DailyRecord[]> {
const history = await getDailyHistory();
return [...history].sort((a, b) => a.date.localeCompare(b.date));
}
/**
 * Restores theme and home-mode preferences from a backup.
 *
 * Rolls back both values if either write fails.
 */
export async function restoreBackupPreferences(
  preferences: {
    themeMode: ThemeMode;
    homeMode: HomeMode;
  },
): Promise<void> {
  if (
    !preferences ||
    !['light', 'dark'].includes(preferences.themeMode) ||
    !['home', 'work'].includes(preferences.homeMode)
  ) {
    throw new Error('Invalid backup preferences.');
  }

  const themeKey = STORAGE_KEYS.themeMode;
  const homeKey = STORAGE_KEYS.homeMode;

  const [previousTheme, previousHome] = await Promise.all([
    AsyncStorage.getItem(themeKey),
    AsyncStorage.getItem(homeKey),
  ]);

  try {
    await AsyncStorage.setItem(
      themeKey,
      JSON.stringify(preferences.themeMode),
    );

    await AsyncStorage.setItem(
      homeKey,
      JSON.stringify(preferences.homeMode),
    );
  } catch (error) {
    // Restore the previous values if either write fails.
    await Promise.allSettled([
      previousTheme === null
        ? AsyncStorage.removeItem(themeKey)
        : AsyncStorage.setItem(themeKey, previousTheme),

      previousHome === null
        ? AsyncStorage.removeItem(homeKey)
        : AsyncStorage.setItem(homeKey, previousHome),
    ]);

    throw error;
  }
}