
import { generateKeyPairSync, sign } from 'node:crypto';
import { encryptPayload } from '../../crypto/presenceCrypto.js';

const BASE_URL = 'http://localhost:3000';

// Fixed test-only 32-byte encryption key
const TEST_PAIR_KEY = '11'.repeat(32);

type TestDevice = {
    deviceId: string;
    displayName: string;
    token: string;
};

async function request(
    path: string,
    method = 'GET',
    body?: unknown,
    token?: string,
) {
    const response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    const data = await response.json().catch(() => ({}));

    return {
        status: response.status,
        data,
    };
}

async function createTestDevice(
    displayName: string,
): Promise<TestDevice> {
    const { privateKey, publicKey } =
        generateKeyPairSync('ed25519');

    const publicKeyDer = publicKey.export({
        format: 'der',
        type: 'spki',
    });

    const publicKeyHex =
        publicKeyDer.subarray(-32).toString('hex');

    const deviceId = `aloha_${publicKeyHex.slice(0, 32)}`;

    // Registration challenge
    const challengeResponse = await request(
        '/auth/challenge',
        'POST',
        { deviceId },
    );

    if (challengeResponse.status !== 200) {
        throw new Error('Could not generate registration challenge');
    }

    const registrationChallenge =
        challengeResponse.data.challenge;

    const registrationSignature = sign(
        null,
        Buffer.from(registrationChallenge, 'hex'),
        privateKey,
    ).toString('hex');

    // Register device
    const registration = await request(
        '/auth/register',
        'POST',
        {
            deviceId,
            displayName,
            blobtarSeed: `test-seed-${displayName}`,
            x25519PublicKey: 'ab'.repeat(32),
            ed25519PublicKey: publicKeyHex,
            challenge: registrationChallenge,
            signature: registrationSignature,
        },
    );

    if (registration.status !== 201) {
        throw new Error(
            `Registration failed: ${JSON.stringify(registration.data)}`,
        );
    }

    // Login challenge
    const loginChallengeResponse = await request(
        '/auth/challenge',
        'POST',
        { deviceId },
    );

    if (loginChallengeResponse.status !== 200) {
        throw new Error('Could not generate login challenge');
    }

    const loginChallenge =
        loginChallengeResponse.data.challenge;

    const loginSignature = sign(
        null,
        Buffer.from(loginChallenge, 'hex'),
        privateKey,
    ).toString('hex');

    // Authenticate device
    const login = await request(
        '/auth/verify',
        'POST',
        {
            deviceId,
            challenge: loginChallenge,
            signature: loginSignature,
        },
    );

    if (login.status !== 200 || !login.data.token) {
        throw new Error(`Login failed for ${displayName}`);
    }

    return {
        deviceId,
        displayName,
        token: login.data.token,
    };
}

function assert(condition: boolean, message: string) {
    if (!condition) {
        throw new Error(`FAILED: ${message}`);
    }

    console.log(`PASS: ${message}`);
}

async function main() {
    console.log('\n--- ALOHA V3 PRESENCE FLOW TEST ---\n');

    // 1. Create three devices

    console.log('Creating test devices...');

    const deviceA = await createTestDevice('Presence Test A');
    const deviceB = await createTestDevice('Presence Test B');
    const deviceC = await createTestDevice('Presence Test C');

    console.log('Three test devices created.');

    // 2. Establish friendship between A and B

    console.log('\nEstablishing friendship between A and B...');

    const friendRequest = await request(
        '/friends/requests',
        'POST',
        { recipientId: deviceB.deviceId },
        deviceA.token,
    );

    assert(
        friendRequest.status === 201,
        'Device A sends a friend request to B',
    );

    const requestId = friendRequest.data.request?.id;

    assert(Boolean(requestId), 'Friend request ID received');

    const acceptance = await request(
        `/friends/requests/${requestId}/accept`,
        'POST',
        {},
        deviceB.token,
    );

    assert(
        acceptance.status === 200,
        'Device B accepts the friend request',
    );

    // 3. Encrypt and publish presence from A to B

    console.log('\nPublishing encrypted presence...');

    const encryptedPresence = encryptPayload(
        JSON.stringify({
            mood: 'happy',
            action: 'working',
        }),
        TEST_PAIR_KEY,
        1,
    );

    const publish = await request(
        `/presence/${deviceB.deviceId}`,
        'PUT',
        {
            ...encryptedPresence,
            expiresAt: new Date(
                Date.now() + 60_000,
            ).toISOString(),
        },
        deviceA.token,
    );

    assert(
        publish.status === 200,
        'Device A publishes encrypted presence for B',
    );

    assert(
        publish.data.status === 'presence_updated',
        'Presence update is acknowledged',
    );

    // 4. Device B retrieves A's presence

    console.log('\nRetrieving presence...');

    const retrieved = await request(
        `/presence/${deviceA.deviceId}`,
        'GET',
        undefined,
        deviceB.token,
    );

    assert(
        retrieved.status === 200,
        'Device B retrieves A presence',
    );

    assert(
        retrieved.data.presence?.ciphertext ===
            encryptedPresence.ciphertext,
        'Retrieved ciphertext matches the published ciphertext',
    );

    assert(
        retrieved.data.presence?.nonce === encryptedPresence.nonce,
        'Retrieved nonce matches the published nonce',
    );

    assert(
        Number(retrieved.data.presence?.counter) === 1,
        'Retrieved presence has counter 1',
    );

    // 5. Device C must not access A's presence

    console.log('\nChecking friendship access control...');

    const unauthorized = await request(
        `/presence/${deviceA.deviceId}`,
        'GET',
        undefined,
        deviceC.token,
    );

    assert(
        unauthorized.status === 403,
        'Non-friend C cannot retrieve A presence',
    );

    // 6. Device B retrieves all friends' presence

    const allPresence = await request(
        '/presence',
        'GET',
        undefined,
        deviceB.token,
    );

    assert(
        allPresence.status === 200,
        'Device B retrieves all friends presence',
    );

    assert(
        allPresence.data.presence?.some(
            (item: { owner_id: string }) =>
                item.owner_id === deviceA.deviceId,
        ),
        'A presence appears in B friends presence list',
    );

    // 7. An old counter must be rejected

    console.log('\nChecking replay protection...');

    const stalePayload = encryptPayload(
        JSON.stringify({
            mood: 'sad',
            action: 'resting',
        }),
        TEST_PAIR_KEY,
        1,
    );

    const stalePublish = await request(
        `/presence/${deviceB.deviceId}`,
        'PUT',
        {
            ...stalePayload,
            expiresAt: new Date(
                Date.now() + 60_000,
            ).toISOString(),
        },
        deviceA.token,
    );

    assert(
        stalePublish.status === 409,
        'Repeated counter is rejected',
    );

    // 8. A newer counter must be accepted

    const newerPayload = encryptPayload(
        JSON.stringify({
            mood: 'calm',
            action: 'studying',
        }),
        TEST_PAIR_KEY,
        2,
    );

    const newerPublish = await request(
        `/presence/${deviceB.deviceId}`,
        'PUT',
        {
            ...newerPayload,
            expiresAt: new Date(
                Date.now() + 60_000,
            ).toISOString(),
        },
        deviceA.token,
    );

    assert(
        newerPublish.status === 200,
        'Newer counter is accepted',
    );

    // 9. Publish presence with a short expiry

    console.log('\nChecking presence expiry...');

    const shortLivedPayload = encryptPayload(
        JSON.stringify({
            mood: 'focused',
            action: 'working',
        }),
        TEST_PAIR_KEY,
        3,
    );

    const shortLivedPublish = await request(
        `/presence/${deviceB.deviceId}`,
        'PUT',
        {
            ...shortLivedPayload,
            expiresAt: new Date(
                Date.now() + 2500,
            ).toISOString(),
        },
        deviceA.token,
    );

    assert(
        shortLivedPublish.status === 200,
        'Short-lived presence is published',
    );

    // Wait until the presence expires
    await new Promise((resolve) => setTimeout(resolve, 3000));

    const expiredPresence = await request(
        `/presence/${deviceA.deviceId}`,
        'GET',
        undefined,
        deviceB.token,
    );

    assert(
        expiredPresence.status === 404,
        'Expired presence is not returned',
    );

    console.log('\n--- ALL PRESENCE FLOW TESTS PASSED ---\n');

    console.log('Test devices created in Neon:');
    console.log(deviceA.deviceId);
    console.log(deviceB.deviceId);
    console.log(deviceC.deviceId);
}

main().catch((error) => {
    console.error('\nPRESENCE FLOW TEST FAILED');
    console.error(error);
    process.exitCode = 1;
});
