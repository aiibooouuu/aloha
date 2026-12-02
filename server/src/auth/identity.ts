
import { sql } from '../database/client.js';

export type PublicIdentity = {
deviceId: string;
x25519PublicKey: string;
ed25519PublicKey: string;
displayName: string;
blobtarSeed: string;
};

export type StoredIdentity = {
id: string;
display_name: string;
x25519_public_key: string;
ed25519_public_key: string;
blobtar_seed: string;
created_at: Date;
updated_at: Date;
};

const isValidPublicKey = (key: string): boolean => {
return /^[0-9a-fA-F]{64}$/.test(key);
};

const isValidDeviceId = (
deviceId: string,
ed25519PublicKey: string
): boolean => {
return deviceId === `aloha_${ed25519PublicKey.slice(0, 32)}`;
};

// Register a new public device identity
export const registerIdentity = async (
identity: PublicIdentity
): Promise<StoredIdentity> => {
const {
    deviceId,
    x25519PublicKey,
    ed25519PublicKey,
    displayName,
    blobtarSeed,
} = identity;

if (!isValidPublicKey(x25519PublicKey)) {
    throw new Error('Invalid X25519 public key');
}

if (!isValidPublicKey(ed25519PublicKey)) {
    throw new Error('Invalid Ed25519 public key');
}

if (!isValidDeviceId(deviceId, ed25519PublicKey)) {
    throw new Error('Device ID does not match public identity');
}

if (
    typeof displayName !== 'string' ||
    displayName.trim().length === 0 ||
    displayName.length > 50
) {
    throw new Error('Invalid display name');
}

if (
    typeof blobtarSeed !== 'string' ||
    blobtarSeed.length === 0 ||
    blobtarSeed.length > 256
) {
    throw new Error('Invalid blobtar seed');
}

const result = await sql`
    INSERT INTO users (
    id,
    display_name,
    x25519_public_key,
    ed25519_public_key,
    blobtar_seed
    )
    VALUES (
    ${deviceId},
    ${displayName.trim()},
    ${x25519PublicKey.toLowerCase()},
    ${ed25519PublicKey.toLowerCase()},
    ${blobtarSeed}
    )
    RETURNING *
`;

return result[0] as StoredIdentity;
};

// Retrieve a registered public identity
export const getIdentity = async (
deviceId: string
): Promise<StoredIdentity | null> => {
const result = await sql`
    SELECT
    id,
    display_name,
    x25519_public_key,
    ed25519_public_key,
    blobtar_seed,
    created_at,
    updated_at
    FROM users
    WHERE id = ${deviceId}
    LIMIT 1
`;

return (result[0] as StoredIdentity | undefined) ?? null;
};
