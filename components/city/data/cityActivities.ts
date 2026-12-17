/**
 * Canonical mood and activity definitions.
 * These ids are stable: they are used in local storage, the encrypted presence
 * payload and the City UI. Never rename an id; add new ones instead.
 */
export type MoodExpression =
  | 'happy'
  | 'love'
  | 'sleepy'
  | 'sad'
  | 'mad'
  | 'surprised'
  | 'smug'
  | 'unsure'
  | 'scared';

export type CityMoodOption = {
  id: string;
  label: string;
  expression: MoodExpression;
  seed: string;
  hue: number;
  tone: number;
};

export type CityActivityOption = {
  id: string;
  label: string;
};

export const MOODS: CityMoodOption[] = [
  {
    id: 'happy',
    label: 'Happy',
    expression: 'happy',
    seed: 'aloha-diary-great',
    hue: 48,
    tone: 0.72,
  },
  {
    id: 'chill',
    label: 'Chill',
    expression: 'smug',
    seed: 'aloha-diary-okay',
    hue: 182,
    tone: 0.62,
  },
  {
    id: 'focused',
    label: 'Focused',
    expression: 'surprised',
    seed: 'aloha-city-focused',
    hue: 224,
    tone: 0.58,
  },
  {
    id: 'excited',
    label: 'Excited',
    expression: 'love',
    seed: 'aloha-diary-good',
    hue: 330,
    tone: 0.68,
  },
  {
    id: 'sleepy',
    label: 'Sleepy',
    expression: 'sleepy',
    seed: 'aloha-city-sleepy',
    hue: 265,
    tone: 0.54,
  },
];

/** Activities map to landmarks in cityPlacement.ts (home stays at the apartment). */
export const ACTIVITIES: CityActivityOption[] = [
  { id: 'home', label: 'Home' },
  { id: 'exercise', label: 'Exercise' },
  { id: 'music', label: 'Music' },
  { id: 'garden', label: 'Gardening' },
  { id: 'hangout', label: 'Hanging out' },
];

export const DEFAULT_ACTION = 'home';

export function getMoodBlobatarUri(mood: CityMoodOption, size = 96): string {
  const params = new URLSearchParams({
    size: String(size),
    background: 'none',
    expression: mood.expression,
    hue: String(mood.hue),
    tone: String(mood.tone),
    gen: '2',
  });

  return `https://blobatar.dev/avatar/${encodeURIComponent(mood.seed)}?${params.toString()}`;
}

export const getMood = (id?: string) => MOODS.find((m) => m.id === id);
export const getActivity = (id?: string) => ACTIVITIES.find((a) => a.id === id);

export const isValidMood = (id: unknown): id is string =>
  typeof id === 'string' && MOODS.some((m) => m.id === id);

export const isValidAction = (id: unknown): id is string =>
  typeof id === 'string' && ACTIVITIES.some((a) => a.id === id);
