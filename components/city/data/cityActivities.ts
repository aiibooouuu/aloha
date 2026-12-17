/**
 * Canonical mood and activity definitions.
 * These ids are stable: they are used in local storage, the encrypted presence
 * payload and the City UI. Never rename an id; add new ones instead.
 */
export type CityMoodOption = { id: string; label: string; emoji: string };
export type CityActivityOption = { id: string; label: string; emoji: string };

export const MOODS: CityMoodOption[] = [
  { id: 'happy', label: 'Happy', emoji: '😊' },
  { id: 'chill', label: 'Chill', emoji: '😌' },
  { id: 'focused', label: 'Focused', emoji: '🎯' },
  { id: 'excited', label: 'Excited', emoji: '🤩' },
  { id: 'sleepy', label: 'Sleepy', emoji: '😴' },
];

/** Activities map to landmarks in cityPlacement.ts (home stays at the apartment). */
export const ACTIVITIES: CityActivityOption[] = [
  { id: 'home', label: 'Home', emoji: '🏠' },
  { id: 'exercise', label: 'Exercise', emoji: '🏋️' },
  { id: 'music', label: 'Music', emoji: '🎵' },
  { id: 'garden', label: 'Gardening', emoji: '🌿' },
  { id: 'hangout', label: 'Hanging out', emoji: '🪑' },
];

export const DEFAULT_ACTION = 'home';

export const getMood = (id?: string) => MOODS.find((m) => m.id === id);
export const getActivity = (id?: string) => ACTIVITIES.find((a) => a.id === id);

export const isValidMood = (id: unknown): id is string =>
  typeof id === 'string' && MOODS.some((m) => m.id === id);

export const isValidAction = (id: unknown): id is string =>
  typeof id === 'string' && ACTIVITIES.some((a) => a.id === id);