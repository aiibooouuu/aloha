import type { DailyRecord } from '@/types/home';
import {
getDailyHistory,
getDailyRecord,
getLocalDateKey,
saveDailyRecord,
} from '@/storage/storage';

/**
 * Returns the device's current local calendar date.
 * Format: YYYY-MM-DD
 */
export function getTodayDateKey(): string {
return getLocalDateKey();
}

/**
 * Returns a date key relative to another date.
 *
 * Example:
 * getRelativeDateKey('2026-09-17', -1)
 * → '2026-09-16'
 */
export function getRelativeDateKey(
date: string,
offsetDays: number,
): string {
const baseDate = new Date(`${date}T00:00:00`);

baseDate.setDate(baseDate.getDate() + offsetDays);

return getLocalDateKey(baseDate);
}

/**
 * Returns yesterday's local date key.
 */
export function getYesterdayDateKey(): string {
return getRelativeDateKey(getTodayDateKey(), -1);
}

/**
 * Determines whether a persisted daily record has been completed.
 */
export function isDailyRecordComplete(
record: DailyRecord | null,
): boolean {
return record?.completedAt !== null && record?.completedAt !== undefined;
}

/**
 * Loads a specific day's record.
 */
export async function getRecord(
date: string,
): Promise<DailyRecord | null> {
return getDailyRecord(date);
}

/**
 * Loads today's record.
 */
export async function getTodayRecord(): Promise<DailyRecord | null> {
return getRecord(getTodayDateKey());
}

/**
 * Saves or updates a specific day's record.
 *
 * The record's date remains the authoritative identity of the record.
 */
export async function saveRecord(
record: DailyRecord,
): Promise<void> {
await saveDailyRecord(record);
}

/**
 * Saves today's record.
 *
 * Prevents an older day's record from accidentally being written
 * through the "today" API.
 */
export async function saveTodayRecord(
record: DailyRecord,
): Promise<void> {
const today = getTodayDateKey();

if (record.date !== today) {
    throw new Error(
    `Cannot save today's record with date ${record.date}.`,
    );
}

await saveRecord(record);
}

/**
 * Marks today's record as completed.
 */
export async function completeTodayRecord(
record: DailyRecord,
): Promise<DailyRecord> {
const today = getTodayDateKey();

if (record.date !== today) {
    throw new Error(
    `Cannot complete today's record with date ${record.date}.`,
    );
}

if (isDailyRecordComplete(record)) {
    return record;
}

const completedRecord: DailyRecord = {
    ...record,
    completedAt: new Date().toISOString(),
};

await saveRecord(completedRecord);

return completedRecord;
}

/**
 * Returns all locally persisted daily records.
 */
export async function getAllRecords(): Promise<DailyRecord[]> {
return getDailyHistory();
}

/**
 * Returns all records sorted from oldest to newest.
 */
export async function getSortedRecords(): Promise<DailyRecord[]> {
const history = await getAllRecords();

return [...history].sort((a, b) =>
    a.date.localeCompare(b.date),
);
}
