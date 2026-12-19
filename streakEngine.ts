import type { DailyRecord } from '@/types/home';
import { getLocalDateKey } from '@/storage/storage';

export type StreakStats = {
currentStreak: number;
longestStreak: number;
completedDays: number;
isTodayComplete: boolean;
isYesterdayComplete: boolean;
};

function isCompleted(record: DailyRecord): boolean {
return record.completedAt !== null;
}

function getSortedRecords(records: DailyRecord[]): DailyRecord[] {
return [...records].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Returns the number of consecutive completed calendar days
 * ending at the supplied date.
 *
 * The supplied date is treated as the device's current day
 * by default.
 */
export function calculateCurrentStreak(
    records: DailyRecord[],
    today = getLocalDateKey(),
    ): number {
    const recordMap = new Map(
        records.map((record) => [record.date, record]),
    );

    const todayRecord = recordMap.get(today);

    // If today hasn't been earned yet, keep yesterday's streak alive.
    let cursor = today;

    if (!todayRecord || !isCompleted(todayRecord)) {
        const yesterday = new Date(`${today}T00:00:00`);
        yesterday.setDate(yesterday.getDate() - 1);
        cursor = getLocalDateKey(yesterday);
    }

    let streak = 0;

    while (true) {
        const record = recordMap.get(cursor);

        if (!record || !isCompleted(record)) {
        break;
        }

        streak += 1;

        const previousDate = new Date(`${cursor}T00:00:00`);
        previousDate.setDate(previousDate.getDate() - 1);
        cursor = getLocalDateKey(previousDate);
    }

    return streak;
}

/**
 * Returns the longest consecutive completed-day streak
 * found anywhere in the supplied history.
 */
export function calculateLongestStreak(
records: DailyRecord[],
): number {
const sortedRecords = getSortedRecords(records);

let longestStreak = 0;
let currentStreak = 0;
let previousCompletedDate: string | null = null;

for (const record of sortedRecords) {
    if (!isCompleted(record)) {
    currentStreak = 0;
    previousCompletedDate = null;
    continue;
    }

    if (previousCompletedDate === null) {
    currentStreak = 1;
    } else {
    const previousDate = new Date(
        `${previousCompletedDate}T00:00:00`,
    );

    previousDate.setDate(previousDate.getDate() + 1);

    const expectedDate = getLocalDateKey(previousDate);

    currentStreak =
        record.date === expectedDate
        ? currentStreak + 1
        : 1;
    }

    longestStreak = Math.max(longestStreak, currentStreak);
    previousCompletedDate = record.date;
}

return longestStreak;
}

/**
 * Counts all completed daily records.
 */
export function countCompletedDays(
records: DailyRecord[],
): number {
return records.filter(isCompleted).length;
}

/**
 * Determines whether today's record is complete.
 */
export function isTodayComplete(
records: DailyRecord[],
today = getLocalDateKey(),
): boolean {
const todayRecord = records.find(
    (record) => record.date === today,
);

return todayRecord ? isCompleted(todayRecord) : false;
}

/**
 * Determines whether yesterday's record is complete.
 */
export function isYesterdayComplete(
records: DailyRecord[],
today = getLocalDateKey(),
): boolean {
const yesterday = new Date(`${today}T00:00:00`);
yesterday.setDate(yesterday.getDate() - 1);

const yesterdayKey = getLocalDateKey(yesterday);

const record = records.find(
    (entry) => entry.date === yesterdayKey,
);

return record ? isCompleted(record) : false;
}

/**
 * Calculates all streak-related statistics from daily history.
 */
export function calculateStreakStats(
records: DailyRecord[],
today = getLocalDateKey(),
): StreakStats {
return {
    currentStreak: calculateCurrentStreak(records, today),
    longestStreak: calculateLongestStreak(records),
    completedDays: countCompletedDays(records),
    isTodayComplete: isTodayComplete(records, today),
    isYesterdayComplete: isYesterdayComplete(records, today),
};
}