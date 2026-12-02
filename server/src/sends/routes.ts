
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { authenticate } from '../auth/middleware.js';

import {
    sendGesture,
    getInbox,
    acknowledgeSend,
} from './service.js';

// Validate encrypted gesture payload

const sendGestureSchema = z.object({
    recipientId: z.string().regex(/^aloha_[0-9a-fA-F]{32}$/),
    ciphertext: z.string().min(1).max(10000),
    nonce: z.string().regex(/^[0-9a-fA-F]{48}$/),
    counter: z.number().int().nonnegative().safe(),
});

// Validate send ID

const sendIdSchema = z.object({
    id: z.string().uuid(),
});

const sendRoutes: FastifyPluginAsync = async (app) => {

    // All send endpoints require authentication

    app.addHook('preHandler', authenticate);

    // 1. Send an encrypted gesture

    app.post('/', async (request, reply) => {
        const body = sendGestureSchema.safeParse(request.body);

        if (!body.success) {
            return reply.code(400).send({
                error: 'Invalid send data',
            });
        }

        try {
            const send = await sendGesture({
                senderId: request.userId!,
                recipientId: body.data.recipientId,
                ciphertext: body.data.ciphertext,
                nonce: body.data.nonce,
                counter: body.data.counter,
            });

            return reply.code(201).send({
                status: 'send_created',
                send: {
                    id: send.id,
                    createdAt: send.created_at,
                    expiresAt: send.expires_at,
                },
            });

        } catch (error) {
            if (error instanceof Error) {
                const messages: Record<string, number> = {
                    'Invalid send participants': 400,
                    'Invalid send ciphertext': 400,
                    'Invalid send nonce': 400,
                    'Invalid send counter': 400,
                    'Gestures can only be sent to accepted friends': 403,
                };

                const statusCode = messages[error.message];

                if (statusCode) {
                    return reply.code(statusCode).send({
                        error: error.message,
                    });
                }
            }

            request.log.error(error, 'Could not send gesture');

            return reply.code(500).send({
                error: 'Could not send gesture',
            });
        }
    });

    // 2. Retrieve the authenticated user's Inbox

    app.get('/inbox', async (request, reply) => {
        try {
            const sends = await getInbox(request.userId!);

            return reply.code(200).send({
                sends,
            });

        } catch (error) {
            request.log.error(error, 'Could not retrieve Inbox');

            return reply.code(500).send({
                error: 'Could not retrieve Inbox',
            });
        }
    });

    // 3. Acknowledge and delete a received gesture

    app.delete('/:id', async (request, reply) => {
        const params = sendIdSchema.safeParse(request.params);

        if (!params.success) {
            return reply.code(400).send({
                error: 'Invalid send ID',
            });
        }

        try {
            const acknowledged = await acknowledgeSend(
                params.data.id,
                request.userId!,
            );

            if (!acknowledged) {
                return reply.code(404).send({
                    error: 'Send not found',
                });
            }

            return reply.code(200).send({
                status: 'send_acknowledged',
            });

        } catch (error) {
            request.log.error(error, 'Could not acknowledge send');

            return reply.code(500).send({
                error: 'Could not acknowledge send',
            });
        }
    });
};

export default sendRoutes;
