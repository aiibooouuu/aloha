
import { generateKeyPairSync, sign } from 'node:crypto';

const BASE_URL = 'http://localhost:3000';

const { privateKey, publicKey } = generateKeyPairSync('ed25519');

const publicKeyDer = publicKey.export({
    format: 'der',
    type: 'spki',
});

const ed25519PublicKey = publicKeyDer.subarray(-32).toString('hex');
const deviceId = `aloha_${ed25519PublicKey.slice(0, 32)}`;

async function post(path: string, body: unknown, token?: string) {
    return fetch(`${BASE_URL}${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
    });
}

async function main() {
    console.log('--- ALOHA SESSION FLOW TEST ---');

    // 1. Register a test device

    const challengeResponse = await post('/auth/challenge', { deviceId });
    const challengeData = await challengeResponse.json() as { challenge: string };

    const signature = sign(
        null,
        Buffer.from(challengeData.challenge, 'hex'),
        privateKey,
    ).toString('hex');

    const registration = await post('/auth/register', {
        deviceId,
        displayName: 'Session Test Device',
        blobtarSeed: 'test-seed',
        x25519PublicKey: 'ab'.repeat(32),
        ed25519PublicKey,
        challenge: challengeData.challenge,
        signature,
    });

    console.log('Registration:', registration.status);

    if (!registration.ok) {
        throw new Error(JSON.stringify(await registration.json()));
    }

    // 2. Login and receive a session token

    const loginChallengeResponse = await post('/auth/challenge', { deviceId });
    const loginChallenge = await loginChallengeResponse.json() as { challenge: string };

    const loginSignature = sign(
        null,
        Buffer.from(loginChallenge.challenge, 'hex'),
        privateKey,
    ).toString('hex');

    const loginResponse = await post('/auth/verify', {
        deviceId,
        challenge: loginChallenge.challenge,
        signature: loginSignature,
    });

    const loginData = await loginResponse.json() as {
        token: string;
        expiresAt: string;
    };

    console.log('Login:', loginResponse.status);
    console.log('Session token received:', Boolean(loginData.token));
    console.log('Session expires:', loginData.expiresAt);

    if (!loginResponse.ok || !loginData.token) {
        throw new Error('Login failed');
    }

    const token = loginData.token;

    // 3. Access protected profile

    const meResponse = await fetch(`${BASE_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
    });

    console.log('Authenticated profile:', meResponse.status);

    // 4. Try accessing profile without a token

    const unauthorizedResponse = await fetch(`${BASE_URL}/auth/me`);

    console.log('Without token rejected:', unauthorizedResponse.status === 401);

    // 5. Logout

    const logoutResponse = await post('/auth/logout', {}, token);

    console.log('Logout:', logoutResponse.status);

    // 6. Verify that revoked token no longer works

    const revokedResponse = await fetch(`${BASE_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
    });

    console.log('Revoked token rejected:', revokedResponse.status === 401);

    if (
        meResponse.status !== 200 ||
        unauthorizedResponse.status !== 401 ||
        logoutResponse.status !== 200 ||
        revokedResponse.status !== 401
    ) {
        throw new Error('One or more session tests failed');
    }

    console.log('\nAll session tests passed.');
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
