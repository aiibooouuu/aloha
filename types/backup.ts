
import type { ThemeMode } from '@/constants/theme';
import type { HomeMode, DailyRecord } from '@/types/home';
import type { Friend } from '@/types/friends';
import type { DiaryEntry } from '@/storage/diary';
import type { UserProfile } from '@/storage/profile';

/**
 * Only stable friend information is backed up.
 * Runtime presence and connection state are intentionally excluded.
 */
export type BackupFriend = Pick<
  Friend,
  'id' | 'name' | 'peerId' | 'identityPublicKey'
> &
  Partial<
    Pick<
      Friend,
      | 'avatarUri'
      | 'avatarSeed'
      | 'x25519PublicKey'
      | 'ed25519PublicKey'
      | 'safetyNumber'
      | 'safetyNumberVerified'
      | 'addedAt'
      | 'updatedAt'
      | 'houseIndex'
      | 'hidden'
    >
  >;

/**
 * The original V3 identity must be restored exactly.
 * Never generate a replacement identity during backup restoration.
 */
export type BackupIdentity = {
  deviceId: string;
  x25519PublicKey: string;
  ed25519PublicKey: string;
  x25519PrivateKey: string;
  ed25519PrivateKey: string;
  createdAt: string;
};

/**
 * Everything in this payload is encrypted before leaving the device.
 */
export type BackupPayload = {
  schemaVersion: 1;
  createdAt: string;

  identity: BackupIdentity;
  profile: UserProfile | null;

  diaryEntries: DiaryEntry[];
  dailyHistory: DailyRecord[];
  friends: BackupFriend[];

  preferences: {
    themeMode: ThemeMode;
    homeMode: HomeMode;
  };
};
