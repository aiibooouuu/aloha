import AsyncStorage from '@react-native-async-storage/async-storage';

export type DiaryMood =
| 'great'
| 'good'
| 'okay'
| 'low'
| 'rough';

export type DiaryEntry = {
id: string;
date: string;
title: string;
content: string;
mood: DiaryMood | null;
createdAt: string;
updatedAt: string;
};

const DIARY_STORAGE_KEY = '@aloha/diary-entries';

function createEntryId(): string {
return `diary_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 9)}`;
}

async function readEntries(): Promise<DiaryEntry[]> {
const raw = await AsyncStorage.getItem(DIARY_STORAGE_KEY);

if (!raw) {
    return [];
}

try {
    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
    return [];
    }

    return parsed as DiaryEntry[];
} catch {
    return [];
}
}

async function writeEntries(entries: DiaryEntry[]): Promise<void> {
await AsyncStorage.setItem(
    DIARY_STORAGE_KEY,
    JSON.stringify(entries),
);
}

export async function getDiaryEntries(): Promise<DiaryEntry[]> {
const entries = await readEntries();

return [...entries].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
);
}

export async function getDiaryEntry(
id: string,
): Promise<DiaryEntry | null> {
const entries = await readEntries();

return entries.find((entry) => entry.id === id) ?? null;
}

export async function getDiaryEntryForDate(
date: string,
): Promise<DiaryEntry | null> {
const entries = await readEntries();

return (
    entries.find((entry) => entry.date === date) ?? null
);
}

export async function saveDiaryEntry(
input: Omit<DiaryEntry, 'id' | 'createdAt' | 'updatedAt'> & {
    id?: string;
},
): Promise<DiaryEntry> {
const entries = await readEntries();
const now = new Date().toISOString();

const existingIndex = input.id
    ? entries.findIndex((entry) => entry.id === input.id)
    : -1;

if (existingIndex >= 0) {
    const existing = entries[existingIndex];

    const updated: DiaryEntry = {
    ...existing,
    date: input.date,
    title: input.title,
    content: input.content,
    mood: input.mood,
    updatedAt: now,
    };

    entries[existingIndex] = updated;
    await writeEntries(entries);

    return updated;
}

const entry: DiaryEntry = {
    id: createEntryId(),
    date: input.date,
    title: input.title,
    content: input.content,
    mood: input.mood,
    createdAt: now,
    updatedAt: now,
};

entries.push(entry);

await writeEntries(entries);

return entry;
}

export async function deleteDiaryEntry(
id: string,
): Promise<void> {
const entries = await readEntries();

await writeEntries(
    entries.filter((entry) => entry.id !== id),
);
}

/**
 * Restores diary entries from a validated backup.
 *
 * Preserves original IDs, dates, moods and timestamps.
 * Replaces the existing diary collection.
 */
export async function restoreDiaryEntries(
  entries: DiaryEntry[],
): Promise<void> {
  if (!Array.isArray(entries)) {
    throw new Error('Invalid backup diary data.');
  }

  const validMoods: DiaryMood[] = [
    'great',
    'good',
    'okay',
    'low',
    'rough',
  ];

  const ids = new Set<string>();

  for (const entry of entries) {
    if (
      !entry ||
      typeof entry.id !== 'string' ||
      !entry.id.trim() ||
      typeof entry.date !== 'string' ||
      !entry.date.trim() ||
      typeof entry.title !== 'string' ||
      typeof entry.content !== 'string' ||
      (entry.mood !== null && !validMoods.includes(entry.mood)) ||
      typeof entry.createdAt !== 'string' ||
      Number.isNaN(Date.parse(entry.createdAt)) ||
      typeof entry.updatedAt !== 'string' ||
      Number.isNaN(Date.parse(entry.updatedAt))
    ) {
      throw new Error('Invalid diary entry in backup.');
    }

    if (ids.has(entry.id)) {
      throw new Error('Duplicate diary entry ID in backup.');
    }

    ids.add(entry.id);
  }

  await writeEntries(entries);
}