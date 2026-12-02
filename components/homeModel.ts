import type {
  ActivityWeight,
  ChecklistItem,
  DailyRecord,
  HomeMode,
} from '@/types/home';

export type {
  ActivityWeight,
  ChecklistItem,
  HomeMode,
} from '@/types/home';

export const ACTIVITY_WEIGHT_POINTS: Record<ActivityWeight, number> = {
  quick: 1,
  standard: 2,
  major: 3,
};

const DOMAIN_BALANCE = {
  home: 0.5,
  work: 0.5,
} as const;

// Labels for the add-task weight picker. There is no time/schedule concept
// anywhere in this screen — not on seeded items, not on new ones. An item
// is just a title plus how much it should count toward today's score.
export const WEIGHT_OPTIONS: {
  value: ActivityWeight;
  label: string;
  points: number;
}[] = [
  { value: 'quick', label: 'Quick', points: ACTIVITY_WEIGHT_POINTS.quick },
  {
    value: 'standard',
    label: 'Standard',
    points: ACTIVITY_WEIGHT_POINTS.standard,
  },
  { value: 'major', label: 'Major', points: ACTIVITY_WEIGHT_POINTS.major },
];

export function computeDomainScore(items: ChecklistItem[]): number {
  if (items.length === 0) return 0;

  const totalPoints = items.reduce(
    (sum, item) => sum + ACTIVITY_WEIGHT_POINTS[item.weight],
    0,
  );

  if (totalPoints === 0) return 0;

  const completedPoints = items
    .filter((item) => item.completed)
    .reduce((sum, item) => sum + ACTIVITY_WEIGHT_POINTS[item.weight], 0);

  return Math.round((completedPoints / totalPoints) * 100);
}

export function computeCompositeScore(
  homeScore: number,
  workScore: number,
): number {
  return Math.round(
    homeScore * DOMAIN_BALANCE.home + workScore * DOMAIN_BALANCE.work,
  );
}

// No `meta`/time field at all — removed at the type level rather than just
// hidden in the UI, so there's no dormant field for a future edit to
// accidentally start populating again.

export const INITIAL_HOME_ITEMS: ChecklistItem[] = [
  {
    id: 'morning',
    title: 'Morning routine',
    completed: true,
    weight: 'standard',
  },
  {
    id: 'water',
    title: 'Drink water',
    completed: true,
    weight: 'quick',
  },
  {
    id: 'main',
    title: 'Main task',
    completed: false,
    weight: 'major',
  },
  {
    id: 'reflection',
    title: 'Evening reflection',
    completed: false,
    weight: 'quick',
  },
];

export const INITIAL_WORK_ITEMS: ChecklistItem[] = [
  {
    id: 'work-1',
    title: 'Review today’s priorities',
    completed: true,
    weight: 'quick',
  },
  {
    id: 'work-2',
    title: 'Main project task',
    completed: false,
    weight: 'major',
  },
  {
    id: 'work-3',
    title: 'Study session',
    completed: false,
    weight: 'standard',
  },
];

export type WeeklyScore = {
  date: string;
  day: string;
  score: number | null;
};

/**
 * Builds the seven-day trend used by Home from persisted daily records.
 *
 * Records that do not exist are represented by null rather than 0.
 * A missing record means Aloha has no data for that calendar day; it should
 * not be presented as a recorded score of zero.
 *
 * The returned range ends on the supplied local date and runs oldest → newest.
 */
export function getWeeklyScores(
  records: DailyRecord[],
  today: string,
): WeeklyScore[] {
  const recordMap = new Map(
    records.map((record) => [record.date, record]),
  );

  const todayDate = new Date(`${today}T00:00:00`);
  const result: WeeklyScore[] = [];

  for (let offset = -6; offset <= 0; offset += 1) {
    const date = new Date(todayDate);
    date.setDate(todayDate.getDate() + offset);

    const dateKey = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');

    const record = recordMap.get(dateKey);

    result.push({
      date: dateKey,
      day: date.toLocaleDateString('en-US', {
        weekday: 'narrow',
      }),
      score: record?.compositeScore ?? null,
    });
  }

  return result;
}

export function getDailyQuote(quotes: string[]): string {
  if (quotes.length === 0) return '';

  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const msPerDay = 1000 * 60 * 60 * 24;
  const dayOfYear = Math.floor(
    (now.getTime() - startOfYear.getTime()) / msPerDay,
  );

  return quotes[dayOfYear % quotes.length];
}
