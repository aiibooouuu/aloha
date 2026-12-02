/**
 * Aloha Friend Invite
 *
 * Creates and validates the small payload displayed as an Aloha QR code.
 *
 * The QR contains only public pairing information.
 * Private keys, messages, and other sensitive local data never belong here.
 *
 * The identityPublicKey is a compressed secp256k1 public key generated
 * by the device identity layer.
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
},
): FriendInvite {
return {
  version: 1,
  peerId: identity.peerId,
  name: identity.name,
  avatarUri: identity.avatarUri,
  avatarSeed: identity.avatarSeed?.trim() || identity.name.trim(),
  identityPublicKey: identity.identityPublicKey,
  createdAt: new Date().toISOString(),
};
}

export function encodeFriendInvite(
invite: FriendInvite,
): string {
const json = JSON.stringify(invite);

return `${FRIEND_INVITE_PREFIX}/${encodeBase64(json)}`;
}

export function decodeFriendInvite(
value: string,
): FriendInvite | null {
try {
    if (
    !value.startsWith(
        `${FRIEND_INVITE_PREFIX}/`,
    )
    ) {
    return null;
    }

    const encoded = value.slice(
    `${FRIEND_INVITE_PREFIX}/`.length,
    );

    if (!encoded) {
    return null;
    }

    const json = decodeBase64(encoded);
    const parsed: unknown = JSON.parse(json);

    if (!isFriendInvite(parsed)) {
    return null;
    }

    return parsed;
} catch {
    return null;
}
}

export function isFriendInvite(
value: unknown,
): value is FriendInvite {
if (!value || typeof value !== 'object') {
    return false;
}

const invite =
    value as Partial<FriendInvite>;

if (
    invite.version !== 1 ||
    typeof invite.peerId !== 'string' ||
    invite.peerId.length === 0 ||
    typeof invite.name !== 'string' ||
    invite.name.trim().length === 0 ||
    (typeof invite.avatarUri !== 'string' &&
    invite.avatarUri !== null) ||
    typeof invite.identityPublicKey !== 'string' ||
    typeof invite.createdAt !== 'string'
) {
    return false;
}

if (
    Number.isNaN(
    Date.parse(invite.createdAt),
    )
) {
    return false;
}

if (
    !isValidPublicKey(
    invite.identityPublicKey,
    )
) {
    return false;
}

if (
  invite.avatarSeed !== undefined &&
  (
    typeof invite.avatarSeed !== 'string' ||
    invite.avatarSeed.trim().length === 0
  )
) {
  return false;
}

const expectedPeerId =
    createPeerId(invite.identityPublicKey);

return invite.peerId === expectedPeerId;
}

function createPeerId(
publicKey: string,
): string {
return `peer_${publicKey.slice(0, 32)}`;
}

function isValidPublicKey(
value: string,
): boolean {
try {
    const bytes = hexToBytes(value);

    if (bytes.length !== 33) {
    return false;
    }

    return secp256k1.utils.isValidPublicKey(
    bytes,
    true,
    );
} catch {
    return false;
}
}

function hexToBytes(
value: string,
): Uint8Array {
if (
    value.length === 0 ||
    value.length % 2 !== 0 ||
    !/^[0-9a-f]+$/i.test(value)
) {
    throw new Error(
    'Invalid hexadecimal value.',
    );
}

const bytes = new Uint8Array(
    value.length / 2,
);

for (
    let index = 0;
    index < bytes.length;
    index += 1
) {
    bytes[index] = Number.parseInt(
    value.slice(
        index * 2,
        index * 2 + 2,
    ),
    16,
    );
}

return bytes;
}

function encodeBase64(
value: string,
): string {
const globalWithBtoa =
    globalThis as typeof globalThis & {
    btoa?: (
        input: string,
    ) => string;
    };

if (
    typeof globalWithBtoa.btoa ===
    'function'
) {
    return globalWithBtoa.btoa(
    encodeURIComponent(value).replace(
        /%([0-9A-F]{2})/g,
        (
        _,
        hex: string,
        ) =>
        String.fromCharCode(
            Number.parseInt(
            hex,
            16,
            ),
        ),
    ),
    );
}

throw new Error(
    'Base64 encoding is unavailable.',
);
}

function decodeBase64(
value: string,
): string {
const globalWithAtob =
    globalThis as typeof globalThis & {
    atob?: (
        input: string,
    ) => string;
    };

if (
    typeof globalWithAtob.atob ===
    'function'
) {
    const binary =
    globalWithAtob.atob(value);

    return decodeURIComponent(
    Array.from(binary)
        .map(
        (character) =>
            `%${character.charCodeAt(0)
            .toString(16)
            .padStart(2, '0')}`,
        )
        .join(''),
    );
}

throw new Error(
    'Base64 decoding is unavailable.',
);
}