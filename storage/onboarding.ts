import AsyncStorage from '@react-native-async-storage/async-storage';

// Dedicated key. The profile name is never used as a completion flag.
const TOUR_COMPLETED_KEY = 'aloha.onboarding.tourCompleted.v1';

export async function hasCompletedTour(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(TOUR_COMPLETED_KEY)) === 'true';
  } catch {
    // If storage can't be read, don't trap the user in the tour.
    return true;
  }
}

export async function markTourCompleted(): Promise<void> {
  await AsyncStorage.setItem(TOUR_COMPLETED_KEY, 'true');
}

// For an optional "Replay tour" action in Settings, once Settings is finished.
export async function resetTourCompletion(): Promise<void> {
  await AsyncStorage.removeItem(TOUR_COMPLETED_KEY);
}