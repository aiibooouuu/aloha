
import {
  generateKeyPairSync,
  sign,
} from 'node:crypto';

import { sql } from '../src/database/client.js';

const BASE_URL = 'http://localhost:3000';

type TestDevice = {
  deviceId: string;
  token: string;
  privateKey: ReturnType<typeof generateKeyPairSync>['privateKey'];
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
    privateKey,
  };
}

function createBackup(
  device: TestDevice,
  version: number,
  invalidSignature = false,
) {
  const nonce = '11'.repeat(24);

  // Test ciphertext only. No real user data is used.
  const ciphertext = version.toString(16).padStart(2, '0').repeat(48);

  const signaturePayload = JSON.stringify({
    version,
    userId: device.deviceId,
    nonce,
    ciphertext,
  });

  const signature = invalidSignature
    ? '00'.repeat(64)
    : sign(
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

async function main() {
  console.log('\n--- ALOHA V3 BACKUP FLOW TEST ---\n');

  try {
    // 1. Create two independent test devices.

    console.log('Creating test devices...');

    const deviceA = await createTestDevice('Backup Test A');
    const deviceB = await createTestDevice('Backup Test B');

    console.log('Two test devices created.');

    // 2. Upload the first backup.

    console.log('\nTesting first backup upload...');

    const backupV1 = createBackup(deviceA, 1);

    const firstUpload = await request(
      '/backups',
      'PUT',
      backupV1,
      deviceA.token,
    );

    assert(
      firstUpload.status === 200,
      'First backup (version 1) is accepted',
    );

    assert(
      firstUpload.data.version === 1,
      'Server returns backup version 1',
    );

    // 3. Reject duplicate version 1.

    const duplicateUpload = await request(
      '/backups',
      'PUT',
      backupV1,
      deviceA.token,
    );

    assert(
      duplicateUpload.status === 409,
      'Duplicate backup version is rejected',
    );

    // 4. Reject an invalid signature.

    console.log('\nTesting signature verification...');

    const invalidBackup = createBackup(
      deviceA,
      2,
      true,
    );

    const invalidUpload = await request(
      '/backups',
      'PUT',
      invalidBackup,
      deviceA.token,
    );

    assert(
      invalidUpload.status === 401,
      'Invalid Ed25519 signature is rejected',
    );

    // 5. Accept the next valid version.

    const backupV2 = createBackup(deviceA, 2);

    const secondUpload = await request(
      '/backups',
      'PUT',
      backupV2,
      deviceA.token,
    );

    assert(
      secondUpload.status === 200,
      'Next backup (version 2) is accepted',
    );

    assert(
      secondUpload.data.version === 2,
      'Server returns backup version 2',
    );

    // 6. Reject a skipped version.

    const skippedBackup = createBackup(deviceA, 4);

    const skippedUpload = await request(
      '/backups',
      'PUT',
      skippedBackup,
      deviceA.token,
    );

    assert(
      skippedUpload.status === 409,
      'Skipped backup version is rejected',
    );

    // 7. Retrieve the stored backup.

    console.log('\nTesting backup retrieval...');

    const retrieved = await request(
      '/backups',
      'GET',
      undefined,
      deviceA.token,
    );

    assert(
      retrieved.status === 200,
      'Device A can retrieve its backup',
    );

    assert(
      retrieved.data.backup?.version === 2,
      'Retrieved backup has the latest version',
    );

    assert(
      retrieved.data.backup?.ciphertext === backupV2.ciphertext,
      'Retrieved ciphertext matches the uploaded ciphertext',
    );

    assert(
      retrieved.data.backup?.nonce === backupV2.nonce,
      'Retrieved nonce matches the uploaded nonce',
    );

    assert(
      retrieved.data.backup?.signature === backupV2.signature,
      'Retrieved signature matches the uploaded signature',
    );

    // 8. Device B must not see Device A's backup.

    const unauthorizedRetrieval = await request(
      '/backups',
      'GET',
      undefined,
      deviceB.token,
    );

    assert(
      unauthorizedRetrieval.status === 404,
      'Device B cannot retrieve Device A backup',
    );

    // 9. Unauthenticated requests must be rejected.

    const unauthenticatedRetrieval = await request(
      '/backups',
    );

    assert(
      unauthenticatedRetrieval.status === 401,
      'Unauthenticated backup retrieval is rejected',
    );

    console.log('\n--- ALL BACKUP FLOW TESTS PASSED ---\n');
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
  console.error('\nBACKUP FLOW TEST FAILED');
  console.error(error);
  process.exitCode = 1;
});
