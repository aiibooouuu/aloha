
import {
getStorageItem,
setStorageItem,
getLocalDateKey,
getDateDifference,
STORAGE_KEYS,
} from '@/storage/storage';

export type LoginStreak = {
currentStreak: number;
longestStreak: number;
lastLoginDate: string;
lastIncreasedDate: string | null;
lastCelebratedDate: string | null;
};

const createInitialStreak = (today: string): LoginStreak => ({
currentStreak: 1,
longestStreak: 1,
lastLoginDate: today,
lastIncreasedDate: null,
lastCelebratedDate: null,
});

export async function recordDailyLogin(): Promise<LoginStreak> {
const today = getLocalDateKey();
const saved = await getStorageItem<LoginStreak>(STORAGE_KEYS.streak);

if (
    !saved ||
    !Number.isInteger(saved.currentStreak) ||
    saved.currentStreak < 1 ||
    typeof saved.lastLoginDate !== 'string'
) {
    const initial = createInitialStreak(today);
    await setStorageItem(STORAGE_KEYS.streak, initial);
    return initial;
}

const difference = getDateDifference(saved.lastLoginDate, today);

// Already recorded today's visit.
if (difference <= 0) {
    return saved;
}

const increased = difference === 1;
const currentStreak = increased ? saved.currentStreak + 1 : 1;

const next: LoginStreak = {
    currentStreak,
    longestStreak: Math.max(saved.longestStreak || 0, currentStreak),
    lastLoginDate: today,
    lastIncreasedDate: increased ? today : null,
    lastCelebratedDate: saved.lastCelebratedDate ?? null,
};

await setStorageItem(STORAGE_KEYS.streak, next);
return next;
}

// Consume the celebration once, even if the app is reopened again today.
export async function consumeLoginStreakCelebration(): Promise<{
streak: LoginStreak;
celebrate: boolean;
}> {
const today = getLocalDateKey();
const saved = await getStorageItem<LoginStreak>(STORAGE_KEYS.streak);

if (!saved) {
    return {
    streak: createInitialStreak(today),
    celebrate: false,
    };
}

const celebrate =
    saved.lastIncreasedDate === today &&
    saved.lastCelebratedDate !== today;

if (celebrate) {
    const updated = {
    ...saved,
    lastCelebratedDate: today,
    };

    await setStorageItem(STORAGE_KEYS.streak, updated);

    return { streak: updated, celebrate: true };
}

return { streak: saved, celebrate: false };
}
