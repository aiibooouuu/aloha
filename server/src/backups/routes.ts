
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { authenticate } from '../auth/middleware.js';

import {
saveBackup,
getBackup,
} from './service.js';

const backupSchema = z.object({
version: z.number().int().positive().safe(),
ciphertext: z.string().min(1).max(20 * 1024 * 1024),
nonce: z.string().length(48),
signature: z.string().length(128),
});

const backupRoutes: FastifyPluginAsync = async (app) => {
app.addHook('preHandler', authenticate);

// Upload or update an encrypted backup.
app.put('/', {
    bodyLimit: 21 * 1024 * 1024,
}, async (request, reply) => {
    const parsed = backupSchema.safeParse(request.body);

    if (!parsed.success) {
    return reply.code(400).send({
        error: 'Invalid backup data',
    });
    }

    try {
    const version = await saveBackup(
        request.userId!,
        parsed.data,
    );

    return reply.code(200).send({
        status: 'backup_saved',
        version,
    });
    } catch (error) {
    if (error instanceof Error) {
        if (error.message === 'Invalid backup data') {
        return reply.code(400).send({
            error: error.message,
        });
        }

        if (error.message === 'Invalid backup signature') {
        return reply.code(401).send({
            error: error.message,
        });
        }

        if (error.message === 'Registered identity not found') {
        return reply.code(404).send({
            error: error.message,
        });
        }

        if (error.message === 'Backup version conflict') {
        return reply.code(409).send({
            error: error.message,
        });
        }
    }

    request.log.error(error, 'Could not save backup');

    return reply.code(500).send({
        error: 'Could not save backup',
    });
    }
});

// Retrieve the authenticated user's encrypted backup.
app.get('/', async (request, reply) => {
    try {
    const backup = await getBackup(request.userId!);

    if (!backup) {
        return reply.code(404).send({
        error: 'No backup found',
        });
    }

    return reply.code(200).send({
        backup,
    });
    } catch (error) {
    request.log.error(error, 'Could not retrieve backup');

    return reply.code(500).send({
        error: 'Could not retrieve backup',
    });
    }
});
};

export default backupRoutes;
