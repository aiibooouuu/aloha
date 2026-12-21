import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getStorageItem,
  setStorageItem,
  STORAGE_KEYS,
} from '@/storage/storage';

export type UserProfile = {
  name: string;
  username?: string;
  avatarSeed: string;
  createdAt: string;
};

function isValidProfile(value: unknown): value is UserProfile {
  if (!value || typeof value !== 'object') return false;

  const profile = value as Partial<UserProfile>;

  return (
    typeof profile.name === 'string' &&
    profile.name.trim().length > 0 &&
    (profile.username === undefined ||
      (typeof profile.username === 'string' &&
        profile.username.trim().length > 0)) &&
    typeof profile.avatarSeed === 'string' &&
    profile.avatarSeed.trim().length > 0 &&
    typeof profile.createdAt === 'string' &&
    !Number.isNaN(Date.parse(profile.createdAt))
  );
}

export async function getUserProfile(): Promise<UserProfile | null> {
  const profile = await getStorageItem<unknown>(STORAGE_KEYS.profile);

  if (!isValidProfile(profile)) return null;

  return profile;
}

export async function saveUserProfile(
  name: string,
  username: string,
): Promise<UserProfile> {
  const normalizedName = name.trim();
  const stableUsername = username.trim();

  if (!normalizedName) {
    throw new Error('Please enter a nickname.');
  }

  if (!stableUsername) {
    throw new Error('A stable Aloha identity is required.');
  }

  const existingProfile = await getUserProfile();

  const profile: UserProfile = {
    name: normalizedName,
    username: existingProfile?.username ?? stableUsername,

    // Blobatar personalisation is based on the user's nickname.
    avatarSeed: normalizedName,

    createdAt:
      existingProfile?.createdAt ?? new Date().toISOString(),
  };

  await setStorageItem(STORAGE_KEYS.profile, profile);

  return profile;
}

export async function restoreUserProfile(
  profile: UserProfile,
): Promise<void> {
  if (!isValidProfile(profile)) {
    throw new Error('Invalid backup profile data.');
  }

  await AsyncStorage.setItem(
    STORAGE_KEYS.profile,
    JSON.stringify({
      name: profile.name,
      ...(profile.username ? { username: profile.username } : {}),
      avatarSeed: profile.avatarSeed,
      createdAt: profile.createdAt,
    }),
  );
}