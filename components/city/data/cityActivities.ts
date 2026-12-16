export type CityMoodOption = { id: string; label: string; emoji: string };
export type CityActivityOption = { id: string; label: string; emoji: string };

export const MOODS: CityMoodOption[] = [
  { id: 'happy', label: 'Happy', emoji: '😊' },
  { id: 'calm', label: 'Calm', emoji: '😌' },
  { id: 'focused', label: 'Focused', emoji: '🎯' },
  { id: 'excited', label: 'Excited', emoji: '🤩' },
  { id: 'tired', label: 'Tired', emoji: '😴' },
  { id: 'sad', label: 'Low', emoji: '😔' },
  { id: 'away', label: 'Away', emoji: '🌙' },
];

/** Action ids match ACTIVITY_SPOTS in cityPlacement.ts (plus home/rest, which stay at the apartment). */
export const ACTIVITIES: CityActivityOption[] = [
  { id: 'exercise', label: 'At the gym', emoji: '🏋️' },
  { id: 'music', label: 'Making music', emoji: '🎵' },
  { id: 'garden', label: 'In the garden', emoji: '🌿' },
  { id: 'hangout', label: 'Hanging out', emoji: '🪑' },
  { id: 'home', label: 'At home', emoji: '🏠' },
  { id: 'rest', label: 'Resting', emoji: '🛋️' },
];

export const getMood = (id?: string) => MOODS.find((m) => m.id === id);
export const getActivity = (id?: string) => ACTIVITIES.find((a) => a.id === id);