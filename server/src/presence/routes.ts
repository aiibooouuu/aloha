
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { authenticate } from '../auth/middleware.js';

import {
    publishPresence,
    getFriendPresence,
    getFriendsPresence,
} from './service.js';

// Validate encrypted presence payload

const publishPresenceSchema = z.object({
    ciphertext: z.string().min(1).max(10000),
    nonce: z.string().regex(/^[0-9a-fA-F]{48}$/),
    counter: z.number().int().nonnegative().safe(),
    expiresAt: z.string().datetime({ offset: true }),
});

// Validate friend ID in route parameters

const friendIdSchema = z.object({
    friendId: z.string().regex(/^aloha_[0-9a-fA-F]{32}$/),
});

const presenceRoutes: FastifyPluginAsync = async (app) => {

    // All presence endpoints require authentication

    app.addHook('preHandler', authenticate);

    // 1. Publish encrypted presence to a friend

    app.put('/:friendId', async (request, reply) => {
        const params = friendIdSchema.safeParse(request.params);
        const body = publishPresenceSchema.safeParse(request.body);

        if (!params.success || !body.success) {
            return reply.code(400).send({
                error: 'Invalid presence data',
            });
        }

        try {
            const presence = await publishPresence({
                ownerId: request.userId!,
                viewerId: params.data.friendId,
                ciphertext: body.data.ciphertext,
                nonce: body.data.nonce,
                counter: body.data.counter,
                expiresAt: new Date(body.data.expiresAt),
            });

            return reply.code(200).send({
                status: 'presence_updated',
                counter: presence.counter,
                expiresAt: presence.expires_at,
            });

        } catch (error) {
            if (error instanceof Error) {
                const messages: Record<string, number> = {
                    'Invalid presence participants': 400,
                    'Invalid presence ciphertext': 400,
                    'Invalid presence nonce': 400,
                    'Invalid presence counter': 400,
                    'Presence expiry must be in the future': 400,
                    'Presence can only be shared with accepted friends': 403,
                    'Stale presence update or counter already used': 409,
                };

                const statusCode = messages[error.message];

                if (statusCode) {
                    return reply.code(statusCode).send({
                        error: error.message,
                    });
                }
            }

            request.log.error(error, 'Could not publish presence');

            return reply.code(500).send({
                error: 'Could not publish presence',
            });
        }
    });

    // 2. Retrieve one friend's encrypted presence

    app.get('/:friendId', async (request, reply) => {
        const params = friendIdSchema.safeParse(request.params);

        if (!params.success) {
            return reply.code(400).send({
                error: 'Invalid friend ID',
            });
        }

        try {
            const presence = await getFriendPresence(
                request.userId!,
                params.data.friendId,
            );

            if (!presence) {
                return reply.code(404).send({
                    error: 'No active presence available',
                });
            }

            return reply.code(200).send({
                presence,
            });

        } catch (error) {
            if (
                error instanceof Error &&
                error.message === 'Presence can only be viewed by accepted friends'
            ) {
                return reply.code(403).send({
                    error: error.message,
                });
            }

            request.log.error(error, 'Could not retrieve friend presence');

            return reply.code(500).send({
                error: 'Could not retrieve friend presence',
            });
        }
    });

    // 3. Retrieve encrypted presence from all accepted friends

    app.get('/', async (request, reply) => {
        try {
            const presence = await getFriendsPresence(request.userId!);

            return reply.code(200).send({
                presence,
            });

        } catch (error) {
            request.log.error(error, 'Could not retrieve friends presence');

            return reply.code(500).send({
                error: 'Could not retrieve friends presence',
            });
        }
    });
};

export default presenceRoutes;
