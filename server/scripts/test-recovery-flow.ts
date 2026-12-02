import {
  generateKeyPairSync,
  sign,
  createPublicKey,
} from 'node:crypto';

import { sql } from '../src/database/client.js';

const BASE_URL = 'http://localhost:3000';

type TestDevice = {
  deviceId: string;
  token: string;
  privateKey: ReturnType<typeof generateKeyPairSync>['privateKey'];
};

type RecoveryKeys = {
  privateKey: ReturnType<typeof generateKeyPairSync>['privateKey'];
  publicKey: string;
};

const createdDeviceIds: string[] = [];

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
      ...(token
        ? { Authorization: `Bearer ${token}` }
        : {}),
    },
    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {}),
  });

  const data = await response.json().catch(() => ({}));

  return {
    status: response.status,
    data,
  };
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`FAILED: ${message}`);
  }

  console.log(`PASS: ${message}`);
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

  const ed25519PublicKey =
    publicKeyDer.subarray(-32).toString('hex');

  const deviceId =
    `aloha_${ed25519PublicKey.slice(0, 32)}`;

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
      ed25519PublicKey,
      challenge: registrationChallenge,
      signature: registrationSignature,
    },
  );

  if (registration.status !== 201) {
    throw new Error(
      `Registration failed: ${JSON.stringify(registration.data)}`,
    );
  }

  createdDeviceIds.push(deviceId);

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
    privateKey,
  };
}

function createRecoveryKeys(): RecoveryKeys {
  const { privateKey, publicKey } =
    generateKeyPairSync('ed25519');

  const publicKeyDer = publicKey.export({
    format: 'der',
    type: 'spki',
  });

  return {
    privateKey,
    publicKey: publicKeyDer.subarray(-32).toString('hex'),
  };
}

function createBackup(
  device: TestDevice,
  version: number,
) {
  const nonce = '11'.repeat(24);
  const ciphertext = version.toString(16).padStart(2, '0').repeat(48);

  const signaturePayload = JSON.stringify({
    version,
    userId: device.deviceId,
    nonce,
    ciphertext,
  });

  const signature = sign(
    null,
    Buffer.from(signaturePayload, 'utf8'),
    device.privateKey,
  ).toString('hex');

  return {
    version,
    ciphertext,
    nonce,
    signature,
  };
}

async function registerRecoveryKey(
  device: TestDevice,
  keys: RecoveryKeys,
) {
  return request(
    '/recovery/key',
    'PUT',
    {
      recoveryPublicKey: keys.publicKey,
    },
    device.token,
  );
}
async function authenticateForRecovery(
  _device: TestDevice,
  keys: RecoveryKeys,
) {
  const challengeResponse = await request(
    '/recovery/challenge',
    'POST',
    {
      recoveryPublicKey: keys.publicKey,
    },
  );

  if (challengeResponse.status !== 200) {
    throw new Error(
      `Recovery challenge failed: ${JSON.stringify(challengeResponse.data)}`
    );
  }

  const { deviceId, challenge } = challengeResponse.data;

  const signature = sign(
    null,
    Buffer.from(challenge, 'hex'),
    keys.privateKey,
  ).toString('hex');

  const verifyResponse = await request(
    '/recovery/verify',
    'POST',
    {
      deviceId,
      challenge,
      signature,
    },
  );

  if (verifyResponse.status !== 200) {
    throw new Error(
      `Recovery verification failed: ${JSON.stringify(verifyResponse.data)}`
    );
  }

  return {
    token: verifyResponse.data.recoveryToken,
  };
}

async function main() {
  console.log('\n--- ALOHA V3 RECOVERY FLOW TEST ---\n');

  try {
    // 1. Create two independent test devices.

    console.log('Creating test devices...');

    const deviceA = await createTestDevice('Recovery Test A');
    const deviceB = await createTestDevice('Recovery Test B');

    console.log('Two test devices created.');

    // 2. Generate separate recovery key pairs.

    console.log('\nTesting recovery key registration...');

    const recoveryKeysA = createRecoveryKeys();
    const recoveryKeysB = createRecoveryKeys();

    const registrationA = await registerRecoveryKey(
      deviceA,
      recoveryKeysA,
    );

    assert(
      registrationA.status === 201,
      'Device A can register its recovery public key',
    );

    // Registering the same key again should succeed.
    // This makes setup safe to retry after a network failure.
    const duplicateRegistration = await registerRecoveryKey(
    deviceA,
    recoveryKeysA,
    );

    assert(
    duplicateRegistration.status >= 200 &&
        duplicateRegistration.status < 300,
    'Re-registering the same recovery public key is accepted',
    );

    // Registering a different key must still be rejected.
    const replacementKeysA = createRecoveryKeys();

    const replacementRegistration = await registerRecoveryKey(
    deviceA,
    replacementKeysA,
    );

    assert(
    replacementRegistration.status === 409,
    'Replacing an existing recovery public key is rejected',
    );

    const registrationB = await registerRecoveryKey(
      deviceB,
      recoveryKeysB,
    );

    assert(
      registrationB.status === 201,
      'Device B can register its recovery public key',
    );

    // 3. Upload a backup for Device A.

    console.log('\nCreating Device A backup...');

    const backup = createBackup(deviceA, 1);

    const backupUpload = await request(
      '/backups',
      'PUT',
      backup,
      deviceA.token,
    );

    assert(
      backupUpload.status === 200,
      'Device A backup is successfully uploaded',
    );

    // 4. Generate a recovery challenge.

    console.log('\nTesting recovery authentication...');

    const challengeResponse = await request(
    '/recovery/challenge',
    'POST',
    {
        recoveryPublicKey: recoveryKeysA.publicKey,
    },
    );
    assert(
      challengeResponse.status === 200,
      'Recovery challenge is generated',
    );

    const challenge = challengeResponse.data.challenge;
    const recoveryDeviceId = challengeResponse.data.deviceId;
    // 5. Invalid signature must be rejected.

    const invalidVerification = await request(
      '/recovery/verify',
      'POST',
      {
        deviceId: deviceA.deviceId,
        challenge,
        signature: '00'.repeat(64),
      },
    );

    assert(
      invalidVerification.status === 401,
      'Invalid recovery signature is rejected',
    );

    // 6. Valid signature must succeed.

    const validSignature = sign(
      null,
      Buffer.from(challenge, 'hex'),
      recoveryKeysA.privateKey,
    ).toString('hex');

    const verification = await request(
      '/recovery/verify',
      'POST',
      {
        deviceId: recoveryDeviceId,
        challenge,
        signature: validSignature,
      },
    );

    assert(
      verification.status === 200,
      'Valid recovery signature is accepted',
    );

    assert(
      verification.data.status === 'recovery_authenticated',
      'Recovery session is issued',
    );

    const recoveryToken = verification.data.recoveryToken;

    assert(
      typeof recoveryToken === 'string' &&
      recoveryToken.length === 43,
      'Recovery token has the expected format',
    );

    // 7. Replaying the same challenge must fail.

    const replay = await request(
      '/recovery/verify',
      'POST',
      {
        deviceId: deviceA.deviceId,
        challenge,
        signature: validSignature,
      },
    );

    assert(
      replay.status === 401,
      'Consumed recovery challenge cannot be reused',
    );

    // 8. Retrieve the backup using the recovery token.

    console.log('\nTesting restricted backup retrieval...');

    const recoveredBackup = await request(
      '/recovery/backup',
      'GET',
      undefined,
      recoveryToken,
    );

    assert(
      recoveredBackup.status === 200,
      'Recovery session can retrieve the encrypted backup',
    );

    assert(
      recoveredBackup.data.backup?.version === 1,
      'Recovered backup has the correct version',
    );

    assert(
      recoveredBackup.data.backup?.ciphertext === backup.ciphertext,
      'Recovered ciphertext matches the uploaded backup',
    );

    assert(
      recoveredBackup.data.backup?.nonce === backup.nonce,
      'Recovered nonce matches the uploaded backup',
    );

    assert(
      recoveredBackup.data.backup?.signature === backup.signature,
      'Recovered signature matches the uploaded backup',
    );

    const originalPublicKey = createPublicKey(
    deviceA.privateKey,
    ).export({
    format: 'der',
    type: 'spki',
    }).subarray(-32).toString('hex');

    assert(
    recoveredBackup.data.identity?.ed25519PublicKey === originalPublicKey,
    'Server returns the original trusted Ed25519 public key',
    );

    // 9. Recovery token must not access normal backup routes.

    const normalBackupAccess = await request(
      '/backups',
      'GET',
      undefined,
      recoveryToken,
    );

    assert(
      normalBackupAccess.status === 401,
      'Recovery token cannot access normal backup routes',
    );

    // 10. Normal token must not access recovery-only routes.

    const normalRecoveryAccess = await request(
      '/recovery/backup',
      'GET',
      undefined,
      deviceA.token,
    );

    assert(
      normalRecoveryAccess.status === 401,
      'Normal session cannot access recovery-only backup route',
    );

    // 11. Device B cannot retrieve Device A's backup.

    const recoveryB = await authenticateForRecovery(
      deviceB,
      recoveryKeysB,
    );

    const unauthorizedBackup = await request(
      '/recovery/backup',
      'GET',
      undefined,
      recoveryB.token,
    );

    assert(
      unauthorizedBackup.status === 404,
      'Device B cannot retrieve Device A backup',
    );

    // 12. Unauthenticated recovery retrieval must fail.

    const unauthenticated = await request(
      '/recovery/backup',
    );

    assert(
      unauthenticated.status === 401,
      'Unauthenticated recovery backup retrieval is rejected',
    );

    console.log('\n--- ALL RECOVERY FLOW TESTS PASSED ---\n');
  } finally {
    console.log('Cleaning up temporary test identities...');

    for (const deviceId of createdDeviceIds) {
      await sql`
        DELETE FROM users
        WHERE id = ${deviceId}
      `;
    }

    console.log('Temporary test identities cleaned up.');
  }
}

main().catch((error) => {
  console.error('\nRECOVERY FLOW TEST FAILED');
  console.error(error);
  process.exitCode = 1;
});
