
/**
 * Aloha Friend Invite
 *
 * QR codes contain public pairing information only.
 * Legacy identity fields are retained for compatibility.
 * V3 identity fields enable signed requests and encrypted presence.
 */

import { secp256k1 } from '@noble/curves/secp256k1.js';
import type { FriendInvite } from '@/types/friends';

export const FRIEND_INVITE_PREFIX = 'aloha://friend';

export function createFriendInvite(
identity: Pick<
    FriendInvite,
    'peerId' | 'name' | 'avatarUri' | 'identityPublicKey'
> & {
    avatarSeed?: string;
    deviceId?: string;
    x25519PublicKey?: string;
    ed25519PublicKey?: string;
},
): FriendInvite {
return {
    version: 1,
    peerId: identity.peerId,
    name: identity.name,
    avatarUri: identity.avatarUri,
    avatarSeed: identity.avatarSeed?.trim() || identity.name.trim(),
    identityPublicKey: identity.identityPublicKey,
    deviceId: identity.deviceId,
    x25519PublicKey: identity.x25519PublicKey,
    ed25519PublicKey: identity.ed25519PublicKey,
    createdAt: new Date().toISOString(),
};
}

export function encodeFriendInvite(invite: FriendInvite): string {
if (!isFriendInvite(invite)) {
    throw new Error('Cannot encode an invalid friend invite.');
}

return `${FRIEND_INVITE_PREFIX}/${encodeBase64(JSON.stringify(invite))}`;
}

export function decodeFriendInvite(value: string): FriendInvite | null {
try {
    if (!value.startsWith(`${FRIEND_INVITE_PREFIX}/`)) {
    return null;
    }

    const encoded = value.slice(`${FRIEND_INVITE_PREFIX}/`.length);
    if (!encoded) return null;

    const parsed: unknown = JSON.parse(decodeBase64(encoded));

    return isFriendInvite(parsed) ? parsed : null;
} catch {
    return null;
}
}

export function isFriendInvite(value: unknown): value is FriendInvite {
if (!value || typeof value !== 'object') return false;

const invite = value as Partial<FriendInvite>;

if (
    invite.version !== 1 ||
    typeof invite.peerId !== 'string' ||
    !invite.peerId.trim() ||
    typeof invite.name !== 'string' ||
    !invite.name.trim() ||
    (typeof invite.avatarUri !== 'string' && invite.avatarUri !== null) ||
    typeof invite.identityPublicKey !== 'string' ||
    typeof invite.createdAt !== 'string' ||
    Number.isNaN(Date.parse(invite.createdAt)) ||
    !isValidLegacyPublicKey(invite.identityPublicKey)
) {
    return false;
}

if (
    invite.avatarSeed !== undefined &&
    (typeof invite.avatarSeed !== 'string' || !invite.avatarSeed.trim())
) {
    return false;
}

// Legacy QR codes remain valid.
const hasAnyV3Field =
    invite.deviceId !== undefined ||
    invite.x25519PublicKey !== undefined ||
    invite.ed25519PublicKey !== undefined;

if (hasAnyV3Field) {
    if (
    typeof invite.deviceId !== 'string' ||
    !/^aloha_[0-9a-f]{32}$/i.test(invite.deviceId) ||
    typeof invite.x25519PublicKey !== 'string' ||
    !/^[0-9a-f]{64}$/i.test(invite.x25519PublicKey) ||
    typeof invite.ed25519PublicKey !== 'string' ||
    !/^[0-9a-f]{64}$/i.test(invite.ed25519PublicKey)
    ) {
    return false;
    }

    if (
    invite.deviceId !==
    `aloha_${invite.ed25519PublicKey.slice(0, 32)}`
    ) {
    return false;
    }
}

return invite.peerId === createPeerId(invite.identityPublicKey);
}

function createPeerId(publicKey: string): string {
return `peer_${publicKey.slice(0, 32)}`;
}

function isValidLegacyPublicKey(value: string): boolean {
try {
    const bytes = hexToBytes(value);

    return (
    bytes.length === 33 &&
    secp256k1.utils.isValidPublicKey(bytes, true)
    );
} catch {
    return false;
}
}

function hexToBytes(value: string): Uint8Array {
if (
    !value ||
    value.length % 2 !== 0 ||
    !/^[0-9a-f]+$/i.test(value)
) {
    throw new Error('Invalid hexadecimal value.');
}

const bytes = new Uint8Array(value.length / 2);

for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
}

return bytes;
}

function encodeBase64(value: string): string {
const encoder = globalThis as typeof globalThis & {
    btoa?: (input: string) => string;
};

if (typeof encoder.btoa !== 'function') {
    throw new Error('Base64 encoding is unavailable.');
}

return encoder.btoa(
    encodeURIComponent(value).replace(
    /%([0-9A-F]{2})/g,
    (_, hex: string) =>
        String.fromCharCode(Number.parseInt(hex, 16)),
    ),
);
}

function decodeBase64(value: string): string {
const decoder = globalThis as typeof globalThis & {
    atob?: (input: string) => string;
};

if (typeof decoder.atob !== 'function') {
    throw new Error('Base64 decoding is unavailable.');
}

const binary = decoder.atob(value);

return decodeURIComponent(
    Array.from(binary)
    .map(
        (character) =>
        `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`,
    )
    .join(''),
);
}
