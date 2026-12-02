import type { DailyRecord } from '@/types/home';
import {
getDailyHistory,
getDailyRecord,
getLocalDateKey,
saveDailyRecord,
} from '@/storage/storage';
import {
INITIAL_HOME_ITEMS,
INITIAL_WORK_ITEMS,
computeCompositeScore,
computeDomainScore,
} from '@/components/homeModel';

function createEmptyDailyRecord(date: string): DailyRecord {
const homeItems = INITIAL_HOME_ITEMS.map((item) => ({
    ...item,
    completed: false,
}));

const workItems = INITIAL_WORK_ITEMS.map((item) => ({
    ...item,
    completed: false,
}));

const homeScore = computeDomainScore(homeItems);
const workScore = computeDomainScore(workItems);

return {
    date,
    startedAt: new Date().toISOString(),
    homeItems,
    workItems,
    homeScore,
    workScore,
    compositeScore: computeCompositeScore(homeScore, workScore),
    completedAt: null,
};
}

/**
 * Returns the device's current local calendar date.
 * Format: YYYY-MM-DD
 */
export function getCurrentDateKey(): string {
return getLocalDateKey();
}

/**
 * Creates and persists a new daily record.
 *
 * If a record already exists for the requested date,
 * that record is returned unchanged.
 */
export async function createDailyRecord(
date = getCurrentDateKey(),
): Promise<DailyRecord> {
const existingRecord = await getDailyRecord(date);

if (existingRecord) {
    return existingRecord;
}

const record = createEmptyDailyRecord(date);

await saveDailyRecord(record);

return record;
}

/**
 * Initializes the current day.
 *
 * Existing current-day data is restored exactly as saved.
 * If no record exists for the current device date,
 * a new daily record is created.
 */
export async function initializeCurrentDay(): Promise<DailyRecord> {
const today = getCurrentDateKey();
const existingRecord = await getDailyRecord(today);

if (existingRecord) {
    return existingRecord;
}

return createDailyRecord(today);
}

/**
 * Checks whether the application has moved to a new
 * calendar day compared with a supplied record.
 */
export function hasDayRolledOver(
record: DailyRecord | null,
): boolean {
if (!record) {
    return false;
}

return record.date !== getCurrentDateKey();
}

/**
 * Preserves a previous daily record when the calendar
 * moves to a new day.
 *
 * This does NOT automatically mark the day as completed.
 */
export async function finalizeDailyRecord(
record: DailyRecord,
): Promise<DailyRecord> {
if (record.completedAt !== null) {
    return record;
}

await saveDailyRecord(record);

return record;
}

/**
 * Ensures that the application has a valid record
 * for the current device date.
 *
 * If the supplied record belongs to an earlier date,
 * that record is preserved and a new record is created
 * for the current date.
 */
export async function ensureCurrentDay(
previousRecord: DailyRecord | null,
): Promise<DailyRecord> {
const today = getCurrentDateKey();

if (previousRecord && previousRecord.date === today) {
    return previousRecord;
}

if (previousRecord && previousRecord.date !== today) {
    await finalizeDailyRecord(previousRecord);
}

return createDailyRecord(today);
}

/**
 * Returns the currently persisted day's record.
 *
 * Unlike initializeCurrentDay(), this does not create
 * anything when the current day does not exist.
 */
export async function getCurrentDay(): Promise<DailyRecord | null> {
return getDailyRecord(getCurrentDateKey());
}

/**
 * Persists an updated record for the current device date.
 *
 * Prevents stale data from an older calendar day from
 * being written through the current-day update API.
 */
export async function updateCurrentDay(
record: DailyRecord,
): Promise<DailyRecord> {
const today = getCurrentDateKey();

if (record.date !== today) {
    throw new Error(
    `Cannot update current day with record dated ${record.date}.`,
    );
}

await saveDailyRecord(record);

return record;
}

/**
 * Checks whether a record exists for the current device date.
 */
export async function hasCurrentDay(): Promise<boolean> {
const record = await getCurrentDay();

return record !== null;
}

/**
 * Returns the complete locally persisted daily history.
 */
export async function getAllDailyRecords(): Promise<DailyRecord[]> {
return getDailyHistory();
}
