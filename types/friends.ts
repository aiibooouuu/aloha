
/**
 * Aloha Friends Types
 *
 * Shared data contracts for friends, City presence,
 * friend requests, sends, and connection verification.
 *
 * This file intentionally contains no networking implementation.
 */

export type PresenceStatus = 'online' | 'away' | 'offline';

export type ConnectionState =
  | 'pending'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'blocked';

/**
 * V3 public identity information.
 *
 * X25519: pair-key agreement.
 * Ed25519: identity signing and verification.
 *
 * Both fields remain optional during the migration
 * from the legacy identity system.
 */
export type V3PublicIdentity = {
  x25519PublicKey?: string;
  ed25519PublicKey?: string;
};

/**
 * Decrypted presence information received from a friend.
 * This is cached locally and is never shared with the server
 * in its decrypted form.
 */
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

  // Legacy identity field. Retained during migration.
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

  // Legacy identity field.
  identityPublicKey: string;

  direction: 'incoming' | 'outgoing';
  createdAt: string;
};

export type FriendRequestAccepted = {
  requestId: string;
  accepterPeerId: string;
  accepterName: string;
  accepterAvatarUri: string | null;
  accepterAvatarSeed?: string;

  // Legacy identity field.
  accepterIdentityPublicKey: string;

  // V3 public identity.
  accepterX25519PublicKey?: string;
  accepterEd25519PublicKey?: string;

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

  // Legacy identity field.
  identityPublicKey: string;

  createdAt: string;
};

export type PresenceUpdate = {
  peerId: string;
  status: PresenceStatus;
  activity: string;
  updatedAt: string;
};

/**
 * Temporary legacy type.
 * Will be replaced by the new encrypted Send system.
 */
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
