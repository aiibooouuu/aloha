
/**
 * Aloha Friends Types
 *
 * Shared data contracts for friends, City presence,
 * friend requests, sends, and connection verification.
 */

export type PresenceStatus = 'online' | 'away' | 'offline';

export type ConnectionState =
  | 'pending'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'blocked';

export type V3PublicIdentity = {
  deviceId?: string;
  x25519PublicKey?: string;
  ed25519PublicKey?: string;
};

export type FriendRequestPayloadV3 = {
  version: 3;
  requestId: string;
  senderDeviceId: string;
  recipientDeviceId: string;

  // Legacy identity binding, covered by the V3 signature.
  senderPeerId: string;
  senderLegacyPublicKey: string;
  recipientPeerId: string;

  senderName: string;
  x25519PublicKey: string;
  ed25519PublicKey: string;
  createdAt: string;
};

export type SignedFriendRequestV3 = {
  payload: FriendRequestPayloadV3;
  signature: string;
};

export type FriendAcceptancePayloadV3 = {
  version: 3;
  requestId: string;
  requesterDeviceId: string;
  accepterDeviceId: string;

  // Legacy identity binding, covered by the V3 signature.
  requesterPeerId: string;
  accepterPeerId: string;
  accepterLegacyPublicKey: string;

  accepterName: string;
  x25519PublicKey: string;
  ed25519PublicKey: string;
  acceptedAt: string;
};

export type SignedFriendAcceptanceV3 = {
  payload: FriendAcceptancePayloadV3;
  signature: string;
};

export type FriendPresence = {
  mood: string;
  action: string;
  expiresAt: string;
  counter?: number;
};

export type Friend = V3PublicIdentity & {
  id: string;
  name: string;
  avatarUri: string | null;
  avatarSeed?: string;
  peerId: string;
  identityPublicKey: string;

  status: PresenceStatus;
  activity: string;
  lastSeenAt: string | null;

  connectionState: ConnectionState;

  safetyNumber: string | null;
  safetyNumberVerified: boolean;

  addedAt: string;
  updatedAt: string;

  // City fields
  houseIndex?: number;
  hidden?: boolean;
  presence?: FriendPresence | null;
};

export type FriendRequest = V3PublicIdentity & {
  id: string;
  peerId: string;
  name: string;
  avatarUri: string | null;
  avatarSeed?: string;
  identityPublicKey: string;

  direction: 'incoming' | 'outgoing';
  createdAt: string;

  signedRequestV3?: SignedFriendRequestV3;
};

export type FriendRequestAccepted = {
  requestId: string;
  accepterPeerId: string;
  accepterName: string;
  accepterAvatarUri: string | null;
  accepterAvatarSeed?: string;
  accepterIdentityPublicKey: string;

  accepterDeviceId?: string;
  accepterX25519PublicKey?: string;
  accepterEd25519PublicKey?: string;

  signedAcceptanceV3?: SignedFriendAcceptanceV3;

  acceptedAt: string;
};

export type FriendRemoved = {
  peerId: string;
  removedAt: string;
};

export type FriendInvite = V3PublicIdentity & {
  version: 1;
  peerId: string;
  name: string;
  avatarUri: string | null;
  avatarSeed?: string;
  identityPublicKey: string;
  createdAt: string;
};

export type PresenceUpdate = {
  peerId: string;
  status: PresenceStatus;
  activity: string;
  updatedAt: string;
};

export type Poke = {
  id: string;
  fromPeerId: string;
  toPeerId: string;
  createdAt: string;
  readAt: string | null;
};

export type SafetyNumberChange = {
  peerId: string;
  previousSafetyNumber: string;
  currentSafetyNumber: string;
  detectedAt: string;
  acknowledgedAt: string | null;
};

export type FriendsState = {
  friends: Friend[];
  requests: FriendRequest[];
  pokes: Poke[];
  safetyNumberChanges: SafetyNumberChange[];
};
