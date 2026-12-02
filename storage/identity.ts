/**
 * Aloha Device Identity
 *
 * Local cryptographic identity foundation for peer-to-peer communication.
 *
 * Public identity information is persisted in AsyncStorage.
 * The private cryptographic key is persisted separately through
 * Expo SecureStore.
 *
 * NOTE:
 * This file intentionally does not implement networking, key exchange,
 * message encryption, or transport.
 *
 * The identity uses a real secp256k1 asymmetric key pair.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoCrypto from 'expo-crypto';
import { secp256k1 } from '@noble/curves/secp256k1.js';

import { STORAGE_KEYS } from '@/storage/storage';

import {
getPrivateIdentityKey,
savePrivateIdentityKey,
} from '@/storage/secureIdentity';

/**
 * @noble/curves expects a Web Crypto-style global random source.
 *
 * React Native does not always expose crypto.getRandomValues(),
 * so bridge Expo's native cryptographic random implementation
 * into the global crypto object before secp256k1.keygen() is used.
 */
function ensureCryptoRandomValues(): void {
const existingCrypto =
    globalThis.crypto as Crypto | undefined;

if (
    existingCrypto &&
    typeof existingCrypto.getRandomValues === 'function'
) {
    return;
}

if (existingCrypto) {
    Object.defineProperty(
    existingCrypto,
    'getRandomValues',
    {
        configurable: true,
        value: ExpoCrypto.getRandomValues,
    },
    );

    return;
}

Object.defineProperty(
    globalThis,
    'crypto',
    {
    configurable: true,
    value: {
        getRandomValues:
        ExpoCrypto.getRandomValues,
    },
    },
);
}

ensureCryptoRandomValues();

export type DeviceIdentity = {
peerId: string;
publicKey: string;
privateKey: string;
createdAt: string;
};

type StoredIdentity = {
peerId: string;
publicKey: string;
createdAt: string;
};

function bytesToHex(
bytes: Uint8Array,
): string {
return Array.from(bytes)
    .map((value) =>
    value.toString(16).padStart(2, '0'),
    )
    .join('');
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

function createPeerId(
publicKey: string,
): string {
return `peer_${publicKey.slice(0, 32)}`;
}

function createIdentity(): {
stored: StoredIdentity;
privateKey: string;
} {
const {
    secretKey: privateKeyBytes,
    publicKey: publicKeyBytes,
} = secp256k1.keygen();

const privateKey =
    bytesToHex(privateKeyBytes);

const publicKey =
    bytesToHex(publicKeyBytes);

const peerId =
    createPeerId(publicKey);

const createdAt =
    new Date().toISOString();

return {
    stored: {
    peerId,
    publicKey,
    createdAt,
    },
    privateKey,
};
}

async function getStoredIdentity(): Promise<
StoredIdentity | null
> {
try {
    const value =
    await AsyncStorage.getItem(
        STORAGE_KEYS.identity,
    );

    if (!value) {
    return null;
    }

    const parsed: unknown =
    JSON.parse(value);

    if (!isStoredIdentity(parsed)) {
    return null;
    }

    return parsed;
} catch (error) {
    console.error(
    'Failed to read device identity:',
    error,
    );

    return null;
}
}

async function saveStoredIdentity(
identity: StoredIdentity,
): Promise<void> {
await AsyncStorage.setItem(
    STORAGE_KEYS.identity,
    JSON.stringify(identity),
);
}

export async function getDeviceIdentity(): Promise<
DeviceIdentity | null
> {
const stored =
    await getStoredIdentity();

if (!stored) {
    return null;
}

const privateKey =
    await getPrivateIdentityKey();

if (!privateKey) {
    return null;
}

if (
    !isPrivateKeyForPublicKey(
    privateKey,
    stored.publicKey,
    )
) {
    return null;
}

return {
    ...stored,
    privateKey,
};
}

export async function createDeviceIdentity(): Promise<
DeviceIdentity
> {
const existingIdentity =
    await getDeviceIdentity();

if (existingIdentity) {
    return existingIdentity;
}

/*
* Migration support:
*
* Older versions stored the private key together with
* the public identity inside AsyncStorage.
*
* If such an identity exists, move the private key into
* SecureStore instead of generating a new identity.
*/
const legacyIdentity =
    await getLegacyIdentity();

if (legacyIdentity) {
    const {
    privateKey,
    ...stored
    } = legacyIdentity;

    if (
    isPrivateKeyForPublicKey(
        privateKey,
        stored.publicKey,
    )
    ) {
    await savePrivateIdentityKey(
        privateKey,
    );

    await saveStoredIdentity(
        stored,
    );

    return {
        ...stored,
        privateKey,
    };
    }

    /*
    * The old identity is invalid, so it is safer
    * to create a new cryptographic identity.
    */
}

const {
    stored,
    privateKey,
} = createIdentity();

await saveStoredIdentity(
    stored,
);

await savePrivateIdentityKey(
    privateKey,
);

return {
    ...stored,
    privateKey,
};
}

export async function initializeDeviceIdentity(): Promise<
DeviceIdentity
> {
return createDeviceIdentity();
}

export async function hasDeviceIdentity(): Promise<boolean> {
const identity =
    await getDeviceIdentity();

return identity !== null;
}

async function getLegacyIdentity(): Promise<
DeviceIdentity | null
> {
try {
    const value =
    await AsyncStorage.getItem(
        STORAGE_KEYS.identity,
    );

    if (!value) {
    return null;
    }

    const parsed: unknown =
    JSON.parse(value);

    if (!isLegacyIdentity(parsed)) {
    return null;
    }

    return parsed;
} catch (error) {
    console.error(
    'Failed to read legacy device identity:',
    error,
    );

    return null;
}
}

function isStoredIdentity(
value: unknown,
): value is StoredIdentity {
if (
    !value ||
    typeof value !== 'object'
) {
    return false;
}

const identity =
    value as Partial<StoredIdentity>;

return (
    typeof identity.peerId === 'string' &&
    identity.peerId.length > 0 &&
    typeof identity.publicKey === 'string' &&
    identity.publicKey.length > 0 &&
    typeof identity.createdAt === 'string' &&
    !Number.isNaN(
    Date.parse(identity.createdAt),
    )
);
}

function isLegacyIdentity(
value: unknown,
): value is DeviceIdentity {
if (
    !value ||
    typeof value !== 'object'
) {
    return false;
}

const identity =
    value as Partial<DeviceIdentity>;

return (
    typeof identity.peerId === 'string' &&
    identity.peerId.length > 0 &&
    typeof identity.publicKey === 'string' &&
    identity.publicKey.length > 0 &&
    typeof identity.privateKey === 'string' &&
    identity.privateKey.length > 0 &&
    typeof identity.createdAt === 'string' &&
    !Number.isNaN(
    Date.parse(identity.createdAt),
    )
);
}

function isPrivateKeyForPublicKey(
privateKey: string,
publicKey: string,
): boolean {
try {
    const privateKeyBytes =
    hexToBytes(privateKey);

    const derivedPublicKey =
    bytesToHex(
        secp256k1.getPublicKey(
        privateKeyBytes,
        true,
        ),
    );

    return (
    derivedPublicKey === publicKey
    );
} catch {
    return false;
}
}