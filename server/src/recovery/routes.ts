
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { authenticate } from '../auth/middleware.js';
import { getIdentity } from '../auth/identity.js';
import {
registerRecoveryPublicKey,
getRecoveryPublicKey,
findDeviceIdByRecoveryPublicKey,
} from '../auth/recovery-key.js';

import { createRecoveryChallenge } from './challenge.js';
import { verifyRecoveryChallenge } from './verify.js';
import { createRecoverySession } from './session.js';
import { authenticateRecovery } from './middleware.js';

import { getBackup } from '../backups/service.js';

// Request validation schemas

const recoveryKeySchema = z.object({
recoveryPublicKey: z.string().regex(/^[0-9a-fA-F]{64}$/),
});

const challengeSchema = z.object({
recoveryPublicKey: z.string().regex(/^[0-9a-fA-F]{64}$/),
});

const verifySchema = z.object({
deviceId: z.string().regex(/^aloha_[0-9a-fA-F]{32}$/),
challenge: z.string().regex(/^[0-9a-fA-F]{64}$/),
signature: z.string().regex(/^[0-9a-fA-F]{128}$/),
});

const recoveryRoutes: FastifyPluginAsync = async (app) => {

// 1. Register a recovery public key.
// Requires a normal authenticated session.

app.put('/key', {
    preHandler: authenticate,
}, async (request, reply) => {
    if (!request.userId) {
    return reply.code(401).send({
        error: 'Authentication required',
    });
    }

    const parsed = recoveryKeySchema.safeParse(request.body);

    if (!parsed.success) {
    return reply.code(400).send({
        error: 'Invalid recovery public key',
    });
    }

    try {
    const result = await registerRecoveryPublicKey(
        request.userId,
        parsed.data.recoveryPublicKey
    );

    return reply.code(201).send(result);
    } catch (error) {
    if (error instanceof Error) {
        if (error.message === 'Recovery key is already registered') {
        return reply.code(409).send({
            error: error.message,
        });
        }

        if (error.message === 'Device identity not found') {
        return reply.code(404).send({
            error: error.message,
        });
        }
    }

    request.log.error(error, 'Recovery key registration failed');

    return reply.code(500).send({
        error: 'Could not register recovery key',
    });
    }
});

// 2. Generate a recovery challenge using the recovery public key.
// The client does not need to know its original device ID.

app.post('/challenge', async (request, reply) => {
    const parsed = challengeSchema.safeParse(request.body);

    if (!parsed.success) {
    return reply.code(400).send({
        error: 'Invalid recovery public key',
    });
    }

    try {
    const deviceId = await findDeviceIdByRecoveryPublicKey(
        parsed.data.recoveryPublicKey
    );

    if (!deviceId) {
        return reply.code(404).send({
        error: 'Recovery account not found',
        });
    }

    const challenge = await createRecoveryChallenge(deviceId);

    return reply.code(200).send({
        deviceId,
        challenge: challenge.challenge,
        expiresAt: challenge.expiresAt,
    });
    } catch (error) {
    request.log.error(error, 'Recovery challenge generation failed');

    return reply.code(500).send({
        error: 'Could not generate recovery challenge',
    });
    }
});

// 3. Verify recovery proof and issue a restricted session.

app.post('/verify', async (request, reply) => {
    const parsed = verifySchema.safeParse(request.body);

    if (!parsed.success) {
    return reply.code(400).send({
        error: 'Invalid recovery authentication data',
    });
    }

    const { deviceId, challenge, signature } = parsed.data;

    try {
    const isVerified = await verifyRecoveryChallenge({
        userId: deviceId,
        challenge,
        signature,
    });

    if (!isVerified) {
        return reply.code(401).send({
        error: 'Recovery verification failed',
        });
    }

    const session = await createRecoverySession(deviceId);

    return reply.code(200).send({
        status: 'recovery_authenticated',
        deviceId,
        recoveryToken: session.token,
        expiresAt: session.expiresAt.toISOString(),
    });
    } catch (error) {
    request.log.error(error, 'Recovery verification failed');

    return reply.code(500).send({
        error: 'Recovery authentication unavailable',
    });
    }
});

// 4. Retrieve encrypted backup using a recovery session only.

app.get('/backup', {
    preHandler: authenticateRecovery,
}, async (request, reply) => {
    if (!request.recoveryUserId) {
    return reply.code(401).send({
        error: 'Recovery authentication required',
    });
    }

    try {
    const identity = await getIdentity(request.recoveryUserId);

    if (!identity) {
        return reply.code(404).send({
        error: 'Device identity not found',
        });
    }

    const backup = await getBackup(request.recoveryUserId);

    if (!backup) {
        return reply.code(404).send({
        error: 'No backup found',
        });
    }

    return reply.code(200).send({
        backup,
        identity: {
        deviceId: identity.id,
        ed25519PublicKey: identity.ed25519_public_key,
        },
    });
    } catch (error) {
    request.log.error(error, 'Recovery backup retrieval failed');

    return reply.code(500).send({
        error: 'Could not retrieve backup',
    });
    }
});
};

export default recoveryRoutes;
