
import {
generateKeyPairSync,
sign,
} from 'node:crypto';

const BASE_URL = 'http://localhost:3000';

// Generate a test Ed25519 identity
const generateIdentity = () => {
const { publicKey, privateKey } = generateKeyPairSync('ed25519');

const publicKeyDer = publicKey.export({
    format: 'der',
    type: 'spki',
}) as Buffer;

const ed25519PublicKey = publicKeyDer
    .subarray(-32)
    .toString('hex');

const x25519PublicKey = 'ab'.repeat(32);

return {
    deviceId: `aloha_${ed25519PublicKey.slice(0, 32)}`,
    ed25519PublicKey,
    x25519PublicKey,
    privateKey,
};
};

// Request a challenge from the server
const requestChallenge = async (deviceId: string) => {
const response = await fetch(`${BASE_URL}/auth/challenge`, {
    method: 'POST',
    headers: {
    'Content-Type': 'application/json',
    },
    body: JSON.stringify({ deviceId }),
});

if (!response.ok) {
    throw new Error(`Challenge request failed: ${response.status}`);
}

return response.json() as Promise<{
    challenge: string;
    deviceId: string;
    expiresAt: number;
}>;
};

// Sign a challenge using the device's private key
const signChallenge = (
challenge: string,
privateKey: ReturnType<typeof generateKeyPairSync>['privateKey']
) => {
return sign(
    null,
    Buffer.from(challenge, 'hex'),
    privateKey
).toString('hex');
};

const runTest = async () => {
console.log('\n--- ALOHA V3 AUTHENTICATION FLOW ---\n');

const identity = generateIdentity();

console.log('1. Generated test device identity');

// Registration challenge
const registrationChallenge = await requestChallenge(
    identity.deviceId
);

console.log('2. Registration challenge received');

const registrationSignature = signChallenge(
    registrationChallenge.challenge,
    identity.privateKey
);

// Register device
const registrationResponse = await fetch(
    `${BASE_URL}/auth/register`,
    {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
    },
    body: JSON.stringify({
        deviceId: identity.deviceId,
        displayName: 'Aloha Test Device',
        blobtarSeed: 'test-blobtar-seed',
        x25519PublicKey: identity.x25519PublicKey,
        ed25519PublicKey: identity.ed25519PublicKey,
        challenge: registrationChallenge.challenge,
        signature: registrationSignature,
    }),
    }
);

const registrationResult = await registrationResponse.json();

console.log(
    '3. Registration:',
    registrationResponse.status,
    registrationResult
);

if (registrationResponse.status !== 201) {
    throw new Error('Device registration failed');
}

// Request login challenge
const loginChallenge = await requestChallenge(identity.deviceId);

console.log('4. Login challenge received');

const loginSignature = signChallenge(
    loginChallenge.challenge,
    identity.privateKey
);

// Authenticate device
const loginResponse = await fetch(
    `${BASE_URL}/auth/verify`,
    {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
    },
    body: JSON.stringify({
        deviceId: identity.deviceId,
        challenge: loginChallenge.challenge,
        signature: loginSignature,
    }),
    }
);

const loginResult = await loginResponse.json();

console.log(
    '5. Authentication:',
    loginResponse.status,
    loginResult
);

if (loginResponse.status !== 200) {
    throw new Error('Device authentication failed');
}

// Test invalid signature
const invalidChallenge = await requestChallenge(identity.deviceId);

const invalidResponse = await fetch(
    `${BASE_URL}/auth/verify`,
    {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
    },
    body: JSON.stringify({
        deviceId: identity.deviceId,
        challenge: invalidChallenge.challenge,
        signature: '00'.repeat(64),
    }),
    }
);

console.log(
    '6. Invalid signature rejected:',
    invalidResponse.status === 401
);

if (invalidResponse.status !== 401) {
    throw new Error('Invalid signature was not rejected');
}

console.log('\nAll authentication flow tests passed.');
};

runTest().catch((error) => {
console.error('\nAuthentication flow test failed:', error);
process.exit(1);
});
