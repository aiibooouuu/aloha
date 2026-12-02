
import type { ThemeMode } from '@/constants/theme';
import type { HomeMode } from '@/types/home';
import type { BackupFriend, BackupPayload } from '@/types/backup';

import { getDeviceIdentityV3 } from '@/crypto/deviceIdentityV3';
import { getDiaryEntries } from '@/storage/diary';
import { getUserProfile } from '@/storage/profile';
import { getFriendsState } from '@/storage/friends';
import {
  getDailyHistory,
  getStorageItem,
  STORAGE_KEYS,
} from '@/storage/storage';



function prepareBackupFriends(
  friends: Awaited<ReturnType<typeof getFriendsState>>['friends'],
): BackupFriend[] {
  return friends.map((friend) => ({
    id: friend.id,
    name: friend.name,
    avatarUri: friend.avatarUri,
    avatarSeed: friend.avatarSeed,
    peerId: friend.peerId,

    // Preserve legacy identity compatibility.
    identityPublicKey: friend.identityPublicKey,

    x25519PublicKey: friend.x25519PublicKey,
    ed25519PublicKey: friend.ed25519PublicKey,
    safetyNumber: friend.safetyNumber,
    safetyNumberVerified: friend.safetyNumberVerified,
    addedAt: friend.addedAt,
    updatedAt: friend.updatedAt,
    houseIndex: friend.houseIndex,
    hidden: friend.hidden,
  }));
}
export async function createBackupPayload(): Promise<BackupPayload> {
  const identity = await getDeviceIdentityV3();

  if (!identity) {
    throw new Error(
      'Aloha identity is unavailable. Initialize or recover your identity before creating a backup.',
    );
  }

  const [
    profile,
    diaryEntries,
    dailyHistory,
    friendsState,
    savedTheme,
    savedHomeMode,
  ] = await Promise.all([
    getUserProfile(),
    getDiaryEntries(),
    getDailyHistory(),
    getFriendsState(),
    getStorageItem<ThemeMode>(STORAGE_KEYS.themeMode),
    getStorageItem<HomeMode>(STORAGE_KEYS.homeMode),
  ]);

  const friends = prepareBackupFriends(friendsState.friends);

  return {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),

    identity: {
      deviceId: identity.deviceId,
      x25519PublicKey: identity.x25519PublicKey,
      ed25519PublicKey: identity.ed25519PublicKey,
      x25519PrivateKey: identity.x25519PrivateKey,
      ed25519PrivateKey: identity.ed25519PrivateKey,
      createdAt: identity.createdAt,
    },

    profile,
    diaryEntries,
    dailyHistory,
    friends,

    preferences: {
      themeMode:
        savedTheme === 'light' || savedTheme === 'dark'
          ? savedTheme
          : 'dark',
      homeMode:
        savedHomeMode === 'home' || savedHomeMode === 'work'
          ? savedHomeMode
          : 'home',
    },
  };
}
