
/**
 * Aloha Friends Storage
 *
 * Local persistence for friends, friend requests,
 * sends (temporary legacy pokes), and safety numbers.
 *
 * Networking, peer discovery, and encryption are
 * intentionally kept outside this module.
 */

import type {
  Friend,
  FriendRequest,
  FriendsState,
  Poke,
  SafetyNumberChange,
} from '@/types/friends';

import {
  getStorageItem,
  setStorageItem,
  STORAGE_KEYS,
} from '@/storage/storage';

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { BackupFriend } from '@/types/backup';

function createEmptyFriendsState(): FriendsState {
  return {
    friends: [],
    requests: [],
    pokes: [],
    safetyNumberChanges: [],
  };
}

export async function getFriendsState(): Promise<FriendsState> {
  const state = await getStorageItem<FriendsState>(
    STORAGE_KEYS.friends,
  );

  if (!state) {
    return createEmptyFriendsState();
  }

  return {
    friends: state.friends ?? [],
    requests: state.requests ?? [],
    pokes: state.pokes ?? [],
    safetyNumberChanges:
      state.safetyNumberChanges ?? [],
  };
}

export async function saveFriendsState(
  state: FriendsState,
): Promise<void> {
  await setStorageItem(STORAGE_KEYS.friends, state);
}

/* -------------------------------------------------------------------------- */
/* Friends                                                                    */
/* -------------------------------------------------------------------------- */

export async function getFriends(): Promise<Friend[]> {
  const state = await getFriendsState();
  return state.friends;
}

export async function getFriend(
  friendId: string,
): Promise<Friend | null> {
  const friends = await getFriends();

  return (
    friends.find((friend) => friend.id === friendId) ??
    null
  );
}

export async function addFriend(
  friend: Friend,
): Promise<void> {
  const state = await getFriendsState();

  const existingIndex = state.friends.findIndex(
    (entry) =>
      entry.id === friend.id ||
      entry.peerId === friend.peerId,
  );

  if (existingIndex >= 0) {
    const friends = [...state.friends];
    friends[existingIndex] = friend;

    await saveFriendsState({
      ...state,
      friends,
    });

    return;
  }

  await saveFriendsState({
    ...state,
    friends: [...state.friends, friend],
  });
}

export async function removeFriend(
  friendId: string,
): Promise<void> {
  const state = await getFriendsState();

  await saveFriendsState({
    ...state,
    friends: state.friends.filter(
      (friend) => friend.id !== friendId,
    ),
  });
}

export async function updateFriend(
  friendId: string,
  updates: Partial<Friend>,
): Promise<Friend | null> {
  const state = await getFriendsState();

  const index = state.friends.findIndex(
    (friend) => friend.id === friendId,
  );

  if (index < 0) {
    return null;
  }

  const updatedFriend: Friend = {
    ...state.friends[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  const friends = [...state.friends];
  friends[index] = updatedFriend;

  await saveFriendsState({
    ...state,
    friends,
  });

  return updatedFriend;
}

/* -------------------------------------------------------------------------- */
/* Friend Requests                                                            */
/* -------------------------------------------------------------------------- */

export async function getFriendRequests(): Promise<
  FriendRequest[]
> {
  const state = await getFriendsState();
  return state.requests;
}

export async function saveFriendRequests(
  requests: FriendRequest[],
): Promise<void> {
  const state = await getFriendsState();

  await saveFriendsState({
    ...state,
    requests,
  });
}

export async function addFriendRequest(
  request: FriendRequest,
): Promise<void> {
  const state = await getFriendsState();

  const existingIndex = state.requests.findIndex(
    (entry) =>
      entry.id === request.id ||
      (
        request.direction === 'incoming' &&
        entry.direction === 'incoming' &&
        entry.peerId === request.peerId
      ),
  );

  const requests = [...state.requests];

  if (existingIndex >= 0) {
    requests[existingIndex] = request;
  } else {
    requests.push(request);
  }

  await saveFriendsState({
    ...state,
    requests,
  });
}


export async function removeFriendRequest(
  requestId: string,
): Promise<void> {
  const state = await getFriendsState();

  await saveFriendsState({
    ...state,
    requests: state.requests.filter(
      (request) => request.id !== requestId,
    ),
  });
}

/* -------------------------------------------------------------------------- */
/* Legacy Pokes                                                               */
/* -------------------------------------------------------------------------- */

export async function getPokes(): Promise<Poke[]> {
  const state = await getFriendsState();
  return state.pokes;
}

export async function savePokes(
  pokes: Poke[],
): Promise<void> {
  const state = await getFriendsState();

  await saveFriendsState({
    ...state,
    pokes,
  });
}

/* -------------------------------------------------------------------------- */
/* Safety Number Changes                                                       */
/* -------------------------------------------------------------------------- */

export async function getSafetyNumberChanges(): Promise<
  SafetyNumberChange[]
> {
  const state = await getFriendsState();

  return state.safetyNumberChanges;
}

export async function saveSafetyNumberChanges(
  changes: SafetyNumberChange[],
): Promise<void> {
  const state = await getFriendsState();

  await saveFriendsState({
    ...state,
    safetyNumberChanges: changes,
  });
}

/**
 * Restores friends from a validated backup.
 *
 * Restores stable friendship information while resetting
 * transient presence and connection state.
 *
 * Pending requests, pokes and notifications are not restored.
 */
export async function restoreFriends(
  backupFriends: BackupFriend[],
): Promise<void> {
  if (!Array.isArray(backupFriends)) {
    throw new Error('Invalid backup friends data.');
  }

  const friendIds = new Set<string>();
  const peerIds = new Set<string>();
  const now = new Date().toISOString();

  const friends: Friend[] = backupFriends.map((friend) => {
    if (
      !friend ||
      typeof friend.id !== 'string' ||
      !friend.id.trim() ||
      typeof friend.name !== 'string' ||
      !friend.name.trim() ||
      typeof friend.peerId !== 'string' ||
      !friend.peerId.trim() ||
      typeof friend.identityPublicKey !== 'string' ||
      !friend.identityPublicKey.trim()
    ) {
      throw new Error('Invalid friend entry in backup.');
    }

    if (friendIds.has(friend.id) || peerIds.has(friend.peerId)) {
      throw new Error('Duplicate friend identity in backup.');
    }

    friendIds.add(friend.id);
    peerIds.add(friend.peerId);

    return {
      ...friend,

      avatarUri: friend.avatarUri ?? null,

      status: 'offline',
      activity: '',
      lastSeenAt: null,
      connectionState: 'disconnected',
      presence: null,

      safetyNumber: friend.safetyNumber ?? null,
      safetyNumberVerified: friend.safetyNumberVerified ?? false,

      addedAt: friend.addedAt ?? now,
      updatedAt: friend.updatedAt ?? friend.addedAt ?? now,
    };
  });

  const restoredState: FriendsState = {
    friends,
    requests: [],
    pokes: [],
    safetyNumberChanges: [],
  };

  await AsyncStorage.setItem(
    STORAGE_KEYS.friends,
    JSON.stringify(restoredState),
  );
}

export type V3PublicIdentity = {
  deviceId?: string;
  x25519PublicKey?: string;
  ed25519PublicKey?: string;
};

