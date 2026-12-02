
/**
 * Aloha V3 Authentication Service
 *
 * Handles:
 * - Existing device authentication.
 * - New device registration.
 * - Ed25519 challenge signing.
 * - Session persistence.
 * - Authenticated identity lookup.
 * - Logout and session revocation.
 */

import { NETWORK_CONFIG } from '@/constants/network';
import { signAuthChallenge } from '@/crypto/identitySigning';
import { getDeviceIdentityV3 } from '@/crypto/deviceIdentityV3';
import { getUserProfile } from '@/storage/profile';
import {
clearAuthSession,
getAuthSession,
saveAuthSession,
type AuthSession,
} from '@/storage/session';

// --------------------------------------------------
// API response types
// --------------------------------------------------

type ChallengeResponse = {
challenge: string;
deviceId: string;
expiresAt: number;
};

type AuthResponse = {
status: 'authenticated';
deviceId: string;
displayName: string;
token: string;
expiresAt: string;
};

type RegisterResponse = {
status: 'registered';
deviceId: string;
displayName: string;
};

export type AuthenticatedIdentity = {
deviceId: string;
displayName: string;
x25519PublicKey: string;
ed25519PublicKey: string;
blobtarSeed: string;
};

// --------------------------------------------------
// API helpers
// --------------------------------------------------

class AuthApiError extends Error {
constructor(
    message: string,
    public readonly status: number,
) {
    super(message);
    this.name = 'AuthApiError';
}
}

async function apiRequest<T>(
path: string,
options: RequestInit = {},
token?: string,
): Promise<T> {
let response: Response;

try {
    response = await fetch(`${NETWORK_CONFIG.apiUrl}${path}`, {
    ...options,
    headers: {
        'Content-Type': 'application/json',
        ...(token
        ? { Authorization: `Bearer ${token}` }
        : {}),
        ...options.headers,
    },
    });
} catch {
    throw new Error(
    'Could not connect to the Aloha server. Check your network connection.',
    );
}

const result: unknown = await response.json().catch(() => null);

if (!response.ok) {
    const message =
    result &&
    typeof result === 'object' &&
    'error' in result &&
    typeof result.error === 'string'
        ? result.error
        : 'The server request failed.';

    throw new AuthApiError(message, response.status);
}

return result as T;
}

function post<T>(
path: string,
body: unknown,
): Promise<T> {
return apiRequest<T>(path, {
    method: 'POST',
    body: JSON.stringify(body),
});
}

// --------------------------------------------------
// Challenge
// --------------------------------------------------

async function requestChallenge(
deviceId: string,
): Promise<ChallengeResponse> {
const result = await post<ChallengeResponse>(
    '/auth/challenge',
    { deviceId },
);

if (
    result.deviceId !== deviceId ||
    !/^[0-9a-f]{64}$/i.test(result.challenge) ||
    !Number.isFinite(result.expiresAt) ||
    result.expiresAt <= Date.now()
) {
    throw new Error('The server returned an invalid challenge.');
}

return result;
}

// --------------------------------------------------
// Session verification
// --------------------------------------------------

async function verifyChallenge(
deviceId: string,
challenge: string,
signature: string,
): Promise<AuthResponse> {
const result = await post<AuthResponse>(
    '/auth/verify',
    {
    deviceId,
    challenge,
    signature,
    },
);

if (
    result.status !== 'authenticated' ||
    result.deviceId !== deviceId ||
    typeof result.token !== 'string' ||
    result.token.length === 0 ||
    Number.isNaN(Date.parse(result.expiresAt))
) {
    throw new Error('The server returned an invalid session.');
}

return result;
}

async function authenticateWithChallenge(
deviceId: string,
): Promise<AuthResponse> {
const challenge = await requestChallenge(deviceId);

const signature = await signAuthChallenge(
    challenge.challenge,
);

return verifyChallenge(
    deviceId,
    challenge.challenge,
    signature,
);
}

// --------------------------------------------------
// New device registration
// --------------------------------------------------

async function registerDevice(): Promise<void> {
const [identity, profile] = await Promise.all([
    getDeviceIdentityV3(),
    getUserProfile(),
]);

if (!identity) {
    throw new Error(
    'V3 device identity is unavailable. Identity recovery is required.',
    );
}

if (!profile?.name?.trim()) {
    throw new Error(
    'Please complete your profile before registering.',
    );
}

const challenge = await requestChallenge(identity.deviceId);

const signature = await signAuthChallenge(
    challenge.challenge,
);

const registration = await post<RegisterResponse>(
    '/auth/register',
    {
    deviceId: identity.deviceId,
    displayName: profile.name.trim(),
    blobtarSeed: profile.avatarSeed,
    x25519PublicKey: identity.x25519PublicKey,
    ed25519PublicKey: identity.ed25519PublicKey,
    challenge: challenge.challenge,
    signature,
    },
);

if (
    registration.status !== 'registered' ||
    registration.deviceId !== identity.deviceId
) {
    throw new Error('Device registration could not be confirmed.');
}
}

// --------------------------------------------------
// Public authentication methods
// --------------------------------------------------

/**
 * Authenticates an existing device or registers a new one.
 *
 * Returns the authenticated session.
 */
export async function authenticateDevice(): Promise<AuthSession> {
const identity = await getDeviceIdentityV3();

if (!identity) {
    throw new Error(
    'V3 device identity not found. Initialize or recover your identity first.',
    );
}

let authentication: AuthResponse;

try {
    // First try normal authentication.
    authentication = await authenticateWithChallenge(
    identity.deviceId,
    );
} catch (error) {
    // Only register when the server explicitly says
    // that this device identity does not exist.
    if (
    !(error instanceof AuthApiError) ||
    error.status !== 401 ||
    error.message !== 'Unknown device identity'
    ) {
    throw error;
    }

    await registerDevice();

    // Registration consumes its challenge.
    // Request a fresh one to create the session.
    authentication = await authenticateWithChallenge(
    identity.deviceId,
    );
}

const session: AuthSession = {
    deviceId: authentication.deviceId,
    token: authentication.token,
    expiresAt: authentication.expiresAt,
};

await saveAuthSession(session);

return session;
}

/**
 * Authenticates an identity restored from an encrypted backup.
 *
 * Unlike authenticateDevice(), this method NEVER registers
 * an unknown device. It only authenticates the recovered identity.
 */
export async function authenticateRestoredDevice(): Promise<AuthSession> {
  const identity = await getDeviceIdentityV3();

  if (!identity) {
    throw new Error(
      'Restored device identity is unavailable. Please restore your backup again.',
    );
  }

  // Authenticate only. Never fall back to device registration.
  const authentication = await authenticateWithChallenge(
    identity.deviceId,
  );

  const session: AuthSession = {
    deviceId: authentication.deviceId,
    token: authentication.token,
    expiresAt: authentication.expiresAt,
  };

  await saveAuthSession(session);

  return session;
}

/**
 * Returns the stored session if it is still valid.
 *
 * This does not automatically refresh an expired session.
 */
export async function getCurrentSession(): Promise<AuthSession | null> {
return getAuthSession();
}

/**
 * Retrieves the authenticated device from the backend.
 */
export async function getAuthenticatedIdentity(): Promise<
AuthenticatedIdentity
> {
const session = await getAuthSession();

if (!session) {
    throw new Error('Authentication required. Please sign in again.');
}

try {
    return await apiRequest<AuthenticatedIdentity>(
    '/auth/me',
    { method: 'GET' },
    session.token,
    );
} catch (error) {
    if (
    error instanceof AuthApiError &&
    error.status === 401
    ) {
    await clearAuthSession();
    }

    throw error;
}
}

/**
 * Revokes the current server session and clears local session storage.
 */
export async function logoutDevice(): Promise<void> {
const session = await getAuthSession();

if (!session) {
    return;
}

try {
    await apiRequest<{ status: string }>(
    '/auth/logout',
    { method: 'POST' },
    session.token,
    );
} finally {
    await clearAuthSession();
}
}
