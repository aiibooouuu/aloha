
import { generateKeyPairSync, sign } from 'node:crypto';
import { encryptPayload } from '../../crypto/presenceCrypto.js';
import { sql } from '../src/database/client.js';

const BASE_URL = 'http://localhost:3000';
const TEST_PAIR_KEY = '22'.repeat(32);

type TestDevice = {
    deviceId: string;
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
            ...(body !== undefined
                ? { 'Content-Type': 'application/json' }
                : {}),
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
    console.log('\n--- ALOHA V3 SENDS FLOW TEST ---\n');

    // 1. Create three test devices

    console.log('Creating test devices...');

    const deviceA = await createTestDevice('Sends Test A');
    const deviceB = await createTestDevice('Sends Test B');
    const deviceC = await createTestDevice('Sends Test C');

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
        'A sends a friend request to B',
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
        'B accepts the friend request',
    );

    // 3. A sends an encrypted gesture to B

    console.log('\nSending encrypted gesture...');

    const encryptedGesture = encryptPayload(
        JSON.stringify({
            type: 'wave',
            sentAt: new Date().toISOString(),
        }),
        TEST_PAIR_KEY,
        1,
    );

    const sendResult = await request(
        '/sends',
        'POST',
        {
            recipientId: deviceB.deviceId,
            ...encryptedGesture,
        },
        deviceA.token,
    );

    assert(
        sendResult.status === 201,
        'A sends an encrypted gesture to B',
    );

    const sendId = sendResult.data.send?.id;

    assert(Boolean(sendId), 'Send ID received');

    // 4. B retrieves the Inbox

    console.log('\nRetrieving Inbox...');

    const inbox = await request(
        '/sends/inbox',
        'GET',
        undefined,
        deviceB.token,
    );

    assert(
        inbox.status === 200,
        'B retrieves the Inbox',
    );

    const receivedSend = inbox.data.sends?.find(
        (item: { id: string }) => item.id === sendId,
    );

    assert(
        Boolean(receivedSend),
        'B sees A gesture in the Inbox',
    );

    assert(
        receivedSend.ciphertext === encryptedGesture.ciphertext,
        'Retrieved ciphertext matches the encrypted gesture',
    );

    assert(
        receivedSend.nonce === encryptedGesture.nonce,
        'Retrieved nonce matches the encrypted gesture',
    );

    assert(
        Number(receivedSend.counter) === 1,
        'Retrieved gesture has the correct counter',
    );

    // 5. C cannot retrieve B's Inbox item

    const inboxC = await request(
        '/sends/inbox',
        'GET',
        undefined,
        deviceC.token,
    );

    assert(
        inboxC.status === 200,
        'C can retrieve their own Inbox',
    );

    assert(
        !inboxC.data.sends?.some(
            (item: { id: string }) => item.id === sendId,
        ),
        'C cannot see B gesture',
    );

    // 6. A and C cannot acknowledge B's send

    console.log('\nChecking acknowledgement permissions...');

    const senderAcknowledgement = await request(
        `/sends/${sendId}`,
        'DELETE',
        undefined,
        deviceA.token,
    );

    console.log(
        'DEBUG sender acknowledgement:',
        senderAcknowledgement.status,
        senderAcknowledgement.data,
    );

    assert(
        senderAcknowledgement.status === 404,
        'Sender A cannot acknowledge their own send',
    );

    const unauthorizedAcknowledgement = await request(
        `/sends/${sendId}`,
        'DELETE',
        undefined,
        deviceC.token,
    );

    assert(
        unauthorizedAcknowledgement.status === 404,
        'Non-recipient C cannot acknowledge B send',
    );

    // 7. Non-friends cannot send gestures

    const nonFriendPayload = encryptPayload(
        JSON.stringify({
            type: 'cheer',
            sentAt: new Date().toISOString(),
        }),
        TEST_PAIR_KEY,
        1,
    );

    const nonFriendSend = await request(
        '/sends',
        'POST',
        {
            recipientId: deviceC.deviceId,
            ...nonFriendPayload,
        },
        deviceA.token,
    );

    assert(
        nonFriendSend.status === 403,
        'A cannot send a gesture to non-friend C',
    );

    // 8. B acknowledges the gesture

    console.log('\nAcknowledging gesture...');

    const acknowledgement = await request(
        `/sends/${sendId}`,
        'DELETE',
        undefined,
        deviceB.token,
    );

    assert(
        acknowledgement.status === 200,
        'B acknowledges the received gesture',
    );

    const secondAcknowledgement = await request(
        `/sends/${sendId}`,
        'DELETE',
        undefined,
        deviceB.token,
    );

    assert(
        secondAcknowledgement.status === 404,
        'Acknowledged gesture cannot be acknowledged again',
    );

    const inboxAfterAcknowledgement = await request(
        '/sends/inbox',
        'GET',
        undefined,
        deviceB.token,
    );

    assert(
        !inboxAfterAcknowledgement.data.sends?.some(
            (item: { id: string }) => item.id === sendId,
        ),
        'Acknowledged gesture is removed from the Inbox',
    );

    // 9. Test expiry

    console.log('\nChecking send expiry...');

    const expiringPayload = encryptPayload(
        JSON.stringify({
            type: 'flowers',
            sentAt: new Date().toISOString(),
        }),
        TEST_PAIR_KEY,
        2,
    );

    const expiringSend = await request(
        '/sends',
        'POST',
        {
            recipientId: deviceB.deviceId,
            ...expiringPayload,
        },
        deviceA.token,
    );

    assert(
        expiringSend.status === 201,
        'Short-lived gesture is stored',
    );

    const expiringSendId = expiringSend.data.send?.id;

// Simulate expiry directly in the test database

await sql`
    UPDATE pending_sends
    SET expires_at = NOW() - INTERVAL '1 minute'
    WHERE id = ${expiringSendId}
`;

    const inboxAfterExpiry = await request(
        '/sends/inbox',
        'GET',
        undefined,
        deviceB.token,
    );

    assert(
        inboxAfterExpiry.status === 200,
        'Inbox remains accessible after expiry',
    );

    assert(
        !inboxAfterExpiry.data.sends?.some(
            (item: { id: string }) => item.id === expiringSendId,
        ),
        'Expired gesture is excluded from the Inbox',
    );

    console.log('\n--- ALL SENDS FLOW TESTS PASSED ---\n');

    console.log('Test devices created in Neon:');
    console.log(deviceA.deviceId);
    console.log(deviceB.deviceId);
    console.log(deviceC.deviceId);
}

main().catch((error) => {
    console.error('\nSENDS FLOW TEST FAILED');
    console.error(error);
    process.exitCode = 1;
});
