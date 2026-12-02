/**
 * Aloha Friend Request Service
 *
 * Handles the domain logic for creating and validating
 * friend requests exchanged between Aloha devices.
 *
 * UI and network transport remain outside this module.
 */

import type {
  FriendInvite,
  FriendRequest,
  FriendRequestAccepted,
  FriendRemoved,
} from '@/types/friends';

import { getDeviceIdentity } from '@/storage/identity';
import { getUserProfile } from '@/storage/profile';

export type FriendRequestEnvelope = {
kind: 'friend_request';
senderPeerId: string;
recipientPeerId: string;
request: FriendRequest;
};

export type FriendRequestAcceptedEnvelope = {
kind: 'friend_request_accepted';
senderPeerId: string;
recipientPeerId: string;
acceptance: FriendRequestAccepted;
};

export type FriendRemovedEnvelope = {
  kind: 'friend_removed';
  senderPeerId: string;
  recipientPeerId: string;
  removal: FriendRemoved;
};

export async function createFriendRequest(
invite: FriendInvite,
): Promise<FriendRequest> {
const identity = await getDeviceIdentity();

if (!identity) {
    throw new Error(
    'Device identity has not been initialized.',
    );
}

if (!invite.peerId) {
    throw new Error(
    'Friend invite is missing a peer ID.',
    );
}

if (!invite.identityPublicKey) {
    throw new Error(
    'Friend invite is missing an identity public key.',
    );
}

if (invite.peerId === identity.peerId) {
    throw new Error(
    'Cannot send a friend request to yourself.',
    );
}
const profile = await getUserProfile();

return {
  id: `${identity.peerId}-${invite.peerId}-${Date.now()}`,
  peerId: identity.peerId,
  name: profile?.name ?? 'Aloha',
  avatarUri: null,
  avatarSeed: profile?.avatarSeed ?? profile?.name ?? 'Aloha',
  identityPublicKey: identity.publicKey,
  direction: 'outgoing',
  createdAt: new Date().toISOString(),
};
}

export function createFriendRequestEnvelope(
request: FriendRequest,
recipientPeerId: string,
): FriendRequestEnvelope {
if (!recipientPeerId) {
    throw new Error(
    'Recipient peer ID is required.',
    );
}

if (!request.peerId) {
    throw new Error(
    'Friend request is missing a sender peer ID.',
    );
}

return {
    kind: 'friend_request',
    senderPeerId: request.peerId,
    recipientPeerId,
    request,
};
}

export function isFriendRequestEnvelope(
value: unknown,
): value is FriendRequestEnvelope {
if (
    typeof value !== 'object' ||
    value === null
) {
    return false;
}

const envelope =
    value as Partial<FriendRequestEnvelope>;

if (
    envelope.kind !== 'friend_request' ||
    typeof envelope.senderPeerId !== 'string' ||
    typeof envelope.recipientPeerId !== 'string' ||
    typeof envelope.request !== 'object' ||
    envelope.request === null
) {
    return false;
}

const request =
    envelope.request as Partial<FriendRequest>;

return (
    typeof request.id === 'string' &&
    typeof request.peerId === 'string' &&
    typeof request.name === 'string' &&
    (
    request.avatarUri === null ||
    typeof request.avatarUri === 'string'
    ) &&
    typeof request.identityPublicKey === 'string' &&
    (
    request.direction === 'incoming' ||
    request.direction === 'outgoing'
    ) &&
    (
      request.avatarSeed === undefined ||
      (
        typeof request.avatarSeed === 'string' &&
        request.avatarSeed.trim().length > 0
      )
    ) &&
    typeof request.createdAt === 'string'
);
}

export function createFriendRequestAcceptedEnvelope(
acceptance: FriendRequestAccepted,
recipientPeerId: string,
): FriendRequestAcceptedEnvelope {
if (!recipientPeerId) {
    throw new Error(
    'Recipient peer ID is required.',
    );
}

if (!acceptance.requestId) {
    throw new Error(
    'Friend request acceptance is missing a request ID.',
    );
}

if (!acceptance.accepterPeerId) {
    throw new Error(
    'Friend request acceptance is missing an accepter peer ID.',
    );
}

return {
    kind: 'friend_request_accepted',
    senderPeerId: acceptance.accepterPeerId,
    recipientPeerId,
    acceptance,
};
}

export function createFriendRemovedEnvelope(
  removal: FriendRemoved,
  recipientPeerId: string,
): FriendRemovedEnvelope {
  if (!recipientPeerId) {
    throw new Error(
      'Recipient peer ID is required.',
    );
  }

  if (!removal.peerId) {
    throw new Error(
      'Friend removal is missing a peer ID.',
    );
  }

  if (!removal.removedAt) {
    throw new Error(
      'Friend removal is missing a timestamp.',
    );
  }

  return {
    kind: 'friend_removed',
    senderPeerId: removal.peerId,
    recipientPeerId,
    removal,
  };
}

export function isFriendRequestAcceptedEnvelope(
value: unknown,
): value is FriendRequestAcceptedEnvelope {
if (
    typeof value !== 'object' ||
    value === null
) {
    return false;
}

const envelope =
    value as Partial<FriendRequestAcceptedEnvelope>;

if (
    envelope.kind !== 'friend_request_accepted' ||
    typeof envelope.senderPeerId !== 'string' ||
    typeof envelope.recipientPeerId !== 'string' ||
    typeof envelope.acceptance !== 'object' ||
    envelope.acceptance === null
) {
    return false;
}

const acceptance =
    envelope.acceptance as Partial<FriendRequestAccepted>;

return (
    typeof acceptance.requestId === 'string' &&
    typeof acceptance.accepterPeerId === 'string' &&
    typeof acceptance.accepterName === 'string' &&
    (
    acceptance.accepterAvatarUri === null ||
    typeof acceptance.accepterAvatarUri === 'string'
    ) &&
    (
      acceptance.accepterAvatarSeed === undefined ||
      (
        typeof acceptance.accepterAvatarSeed === 'string' &&
        acceptance.accepterAvatarSeed.trim().length > 0
      )
    ) &&
    typeof acceptance.accepterIdentityPublicKey === 'string' &&
    typeof acceptance.acceptedAt === 'string'
);
}

export function isFriendRemovedEnvelope(
  value: unknown,
): value is FriendRemovedEnvelope {
  if (
    typeof value !== 'object' ||
    value === null
  ) {
    return false;
  }

  const envelope =
    value as Partial<FriendRemovedEnvelope>;

  if (
    envelope.kind !== 'friend_removed' ||
    typeof envelope.senderPeerId !== 'string' ||
    typeof envelope.recipientPeerId !== 'string' ||
    typeof envelope.removal !== 'object' ||
    envelope.removal === null
  ) {
    return false;
  }

  const removal =
    envelope.removal as Partial<FriendRemoved>;

  return (
    typeof removal.peerId === 'string' &&
    removal.peerId.length > 0 &&
    typeof removal.removedAt === 'string' &&
    !Number.isNaN(
      Date.parse(removal.removedAt),
    )
  );
}