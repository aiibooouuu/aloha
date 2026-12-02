
import { generateKeyPairSync, sign } from 'node:crypto';

const BASE_URL = 'http://localhost:3000';

type TestDevice = {
    deviceId: string;
    displayName: string;
    privateKey: ReturnType<typeof generateKeyPairSync>['privateKey'];
    publicKey: string;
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

// Register and authenticate a test device

async function createTestDevice(displayName: string): Promise<TestDevice> {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');

    const publicKeyDer = publicKey.export({
        format: 'der',
        type: 'spki',
    });

    const publicKeyHex = publicKeyDer.subarray(-32).toString('hex');
    const deviceId = `aloha_${publicKeyHex.slice(0, 32)}`;

    // Request registration challenge

    const challengeResponse = await request(
        '/auth/challenge',
        'POST',
        { deviceId },
    );

    if (challengeResponse.status !== 200) {
        throw new Error('Could not generate registration challenge');
    }

    const registrationChallenge = challengeResponse.data.challenge;

    const registrationSignature = sign(
        null,
        Buffer.from(registrationChallenge, 'hex'),
        privateKey,
    ).toString('hex');

    // Register device

    const registration = await request('/auth/register', 'POST', {
        deviceId,
        displayName,
        blobtarSeed: `test-seed-${displayName}`,
        x25519PublicKey: 'ab'.repeat(32),
        ed25519PublicKey: publicKeyHex,
        challenge: registrationChallenge,
        signature: registrationSignature,
    });

    if (registration.status !== 201) {
        throw new Error(
            `Registration failed for ${displayName}: ${JSON.stringify(registration.data)}`,
        );
    }

    // Request login challenge

    const loginChallengeResponse = await request(
        '/auth/challenge',
        'POST',
        { deviceId },
    );

    if (loginChallengeResponse.status !== 200) {
        throw new Error('Could not generate login challenge');
    }

    const loginChallenge = loginChallengeResponse.data.challenge;

    const loginSignature = sign(
        null,
        Buffer.from(loginChallenge, 'hex'),
        privateKey,
    ).toString('hex');

    // Authenticate device

    const login = await request('/auth/verify', 'POST', {
        deviceId,
        challenge: loginChallenge,
        signature: loginSignature,
    });

    if (login.status !== 200 || !login.data.token) {
        throw new Error(`Login failed for ${displayName}`);
    }

    return {
        deviceId,
        displayName,
        privateKey,
        publicKey: publicKeyHex,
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
    console.log('\n--- ALOHA V3 FRIENDS FLOW TEST ---\n');

    // 1. Create two test devices

    console.log('Creating test devices...');

    const deviceA = await createTestDevice('Friend Test A');
    const deviceB = await createTestDevice('Friend Test B');

    console.log(`Device A: ${deviceA.deviceId}`);
    console.log(`Device B: ${deviceB.deviceId}`);

    // 2. Device A sends a request to Device B

    console.log('\nSending friend request...');

    const sendResult = await request(
        '/friends/requests',
        'POST',
        { recipientId: deviceB.deviceId },
        deviceA.token,
    );

    assert(sendResult.status === 201, 'Device A sends friend request');

    const requestId = sendResult.data.request?.id;

    assert(Boolean(requestId), 'Friend request ID received');

    // 3. Device B checks incoming requests

    const incoming = await request(
        '/friends/requests/incoming',
        'GET',
        undefined,
        deviceB.token,
    );

    assert(incoming.status === 200, 'Device B retrieves incoming requests');

    assert(
        incoming.data.requests?.some(
            (item: { id: string }) => item.id === requestId,
        ),
        'Device B sees Device A request',
    );

    // 4. Device A checks outgoing requests

    const outgoing = await request(
        '/friends/requests/outgoing',
        'GET',
        undefined,
        deviceA.token,
    );

    assert(outgoing.status === 200, 'Device A retrieves outgoing requests');

    assert(
        outgoing.data.requests?.some(
            (item: { id: string }) => item.id === requestId,
        ),
        'Device A sees its pending request',
    );

    // 5. Try sending a duplicate request

    const duplicate = await request(
        '/friends/requests',
        'POST',
        { recipientId: deviceB.deviceId },
        deviceA.token,
    );

    assert(
        duplicate.status === 409,
        'Duplicate request in the same direction is rejected',
    );

    // 6. Try sending a reverse request

    const reverse = await request(
        '/friends/requests',
        'POST',
        { recipientId: deviceA.deviceId },
        deviceB.token,
    );

    assert(
        reverse.status === 409,
        'Duplicate request in the reverse direction is rejected',
    );

    // 7. Device B accepts the request

    const acceptance = await request(
        `/friends/requests/${requestId}/accept`,
        'POST',
        {},
        deviceB.token,
    );

    assert(acceptance.status === 200, 'Device B accepts friend request');

    // 8. Both devices retrieve their friends

    const friendsA = await request(
        '/friends',
        'GET',
        undefined,
        deviceA.token,
    );

    const friendsB = await request(
        '/friends',
        'GET',
        undefined,
        deviceB.token,
    );

    assert(friendsA.status === 200, 'Device A retrieves friends');
    assert(friendsB.status === 200, 'Device B retrieves friends');

    assert(
        friendsA.data.friends?.some(
            (friend: { id: string }) => friend.id === deviceB.deviceId,
        ),
        'Device B appears in Device A friends list',
    );

    assert(
        friendsB.data.friends?.some(
            (friend: { id: string }) => friend.id === deviceA.deviceId,
        ),
        'Device A appears in Device B friends list',
    );

    // 9. Verify friendship prevents another request

    const requestAfterAcceptance = await request(
        '/friends/requests',
        'POST',
        { recipientId: deviceB.deviceId },
        deviceA.token,
    );

    assert(
        requestAfterAcceptance.status === 409,
        'Friend request blocked after friendship is established',
    );

    console.log('\n--- ALL FRIENDS FLOW TESTS PASSED ---\n');

    console.log('Test devices created in Neon:');
    console.log(deviceA.deviceId);
    console.log(deviceB.deviceId);
}

main().catch((error) => {
    console.error('\nFRIENDS FLOW TEST FAILED');
    console.error(error);
    process.exitCode = 1;
});
