
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getStorageItem,
  setStorageItem,
  STORAGE_KEYS,
} from '@/storage/storage';

export type UserProfile = {
  name: string;
  avatarSeed: string;
  createdAt: string;
};

export async function getUserProfile(): Promise<UserProfile | null> {
  const profile = await getStorageItem<UserProfile>(
    STORAGE_KEYS.profile,
  );

  if (
    !profile ||
    typeof profile.name !== 'string' ||
    typeof profile.avatarSeed !== 'string' ||
    typeof profile.createdAt !== 'string'
  ) {
    return null;
  }

  return profile;
}

export async function saveUserProfile(
  name: string,
): Promise<UserProfile> {
  const normalizedName = name.trim();

  if (!normalizedName) {
    throw new Error('Please enter a nickname.');
  }

  const existingProfile = await getUserProfile();

  const profile: UserProfile = {
    name: normalizedName,
    avatarSeed: existingProfile?.avatarSeed || normalizedName,
    createdAt: existingProfile?.createdAt || new Date().toISOString(),
  };

  await setStorageItem(STORAGE_KEYS.profile, profile);

  return profile;
}

/**
 * Restores the exact profile saved in a backup.
 * Preserves the original avatar seed and creation timestamp.
 * Storage errors are allowed to propagate to the restore coordinator.
 */
export async function restoreUserProfile(
  profile: UserProfile,
): Promise<void> {
  if (
    !profile ||
    typeof profile.name !== 'string' ||
    !profile.name.trim() ||
    typeof profile.avatarSeed !== 'string' ||
    !profile.avatarSeed.trim() ||
    typeof profile.createdAt !== 'string' ||
    Number.isNaN(Date.parse(profile.createdAt))
  ) {
    throw new Error('Invalid backup profile data.');
  }

  await AsyncStorage.setItem(
    STORAGE_KEYS.profile,
    JSON.stringify({
      name: profile.name,
      avatarSeed: profile.avatarSeed,
      createdAt: profile.createdAt,
    }),
  );
}
