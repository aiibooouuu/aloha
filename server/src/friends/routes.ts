
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { authenticate } from '../auth/middleware.js';

import {
    sendFriendRequest,
    getIncomingRequests,
    getOutgoingRequests,
    acceptFriendRequest,
    rejectFriendRequest,
    cancelFriendRequest,
    getFriends,
    removeFriend,
} from './service.js';

import {
    syncAcceptedFriendship,
} from './service.js';
const friendRequestSchema = z.object({
    recipientId: z.string().regex(/^aloha_[0-9a-fA-F]{32}$/),
});

const requestIdSchema = z.object({
    id: z.string().uuid(),
});

const friendIdSchema = z.object({
    id: z.string().regex(/^aloha_[0-9a-fA-F]{32}$/),
});

const friendRoutes: FastifyPluginAsync = async (app) => {

    // All friend endpoints require authentication

    app.addHook('preHandler', authenticate);

    app.post('/sync-accepted', async (request, reply) => {
        const bodySchema = z.object({
            signedRequest: z.unknown(),
            signedAcceptance: z.unknown(),
        });

        const parsed = bodySchema.safeParse(request.body);

        if (!parsed.success) {
            return reply.code(400).send({
                error: 'Invalid friendship proof',
            });
        }

        try {
            await syncAcceptedFriendship(
                request.userId!,
                parsed.data.signedRequest as Parameters<
                    typeof syncAcceptedFriendship
                >[1],
                parsed.data.signedAcceptance as Parameters<
                    typeof syncAcceptedFriendship
                >[2],
            );

            return reply.code(200).send({
                status: 'friendship_synced',
            });
        } catch (error) {
            const message = error instanceof Error
                ? error.message
                : 'Friendship sync failed';

            const clientErrors = new Set([
                'Missing signed friendship proof',
                'Invalid friendship proof',
                'Invalid friendship timestamps',
                'Authenticated device is not part of this friendship',
                'One or both devices are not registered',
                'Friendship identity does not match registered keys',
                'Friendship signature verification failed',
            ]);

            if (clientErrors.has(message)) {
                return reply.code(403).send({
                    error: message,
                });
            }

            request.log.error(error, 'Could not sync accepted friendship');

            return reply.code(500).send({
                error: 'Could not sync accepted friendship',
            });
        }
    });


    // 1. Send a friend request

    app.post('/requests', async (request, reply) => {
        const parsed = friendRequestSchema.safeParse(request.body);

        if (!parsed.success) {
            return reply.code(400).send({
                error: 'Invalid recipient ID',
            });
        }

        try {
            const result = await sendFriendRequest(
                request.userId!,
                parsed.data.recipientId,
            );

            return reply.code(201).send({
                status: 'request_sent',
                request: result,
            });

        } catch (error) {
            if (error instanceof Error) {
                const messages: Record<string, number> = {
                    'You cannot send a friend request to yourself': 400,
                    'User not found': 404,
                    'You are already friends': 409,
                    'A pending friend request already exists': 409,
                };

                const statusCode = messages[error.message];

                if (statusCode) {
                    return reply.code(statusCode).send({
                        error: error.message,
                    });
                }
            }

            request.log.error(error, 'Could not send friend request');

            return reply.code(500).send({
                error: 'Could not send friend request',
            });
        }
    });

    // 2. Get incoming friend requests

    app.get('/requests/incoming', async (request, reply) => {
        try {
            const requests = await getIncomingRequests(request.userId!);

            return reply.code(200).send({
                requests,
            });

        } catch (error) {
            request.log.error(error, 'Could not fetch incoming requests');

            return reply.code(500).send({
                error: 'Could not fetch incoming requests',
            });
        }
    });

    // 3. Get outgoing friend requests

    app.get('/requests/outgoing', async (request, reply) => {
        try {
            const requests = await getOutgoingRequests(request.userId!);

            return reply.code(200).send({
                requests,
            });

        } catch (error) {
            request.log.error(error, 'Could not fetch outgoing requests');

            return reply.code(500).send({
                error: 'Could not fetch outgoing requests',
            });
        }
    });

    // 4. Accept an incoming friend request

    app.post('/requests/:id/accept', async (request, reply) => {
        const parsed = requestIdSchema.safeParse(request.params);

        if (!parsed.success) {
            return reply.code(400).send({
                error: 'Invalid request ID',
            });
        }

        try {
            const accepted = await acceptFriendRequest(
                parsed.data.id,
                request.userId!,
            );

            if (!accepted) {
                return reply.code(404).send({
                    error: 'Pending friend request not found',
                });
            }

            return reply.code(200).send({
                status: 'request_accepted',
            });

        } catch (error) {
            request.log.error(error, 'Could not accept friend request');

            return reply.code(500).send({
                error: 'Could not accept friend request',
            });
        }
    });

    // 5. Reject an incoming friend request

    app.post('/requests/:id/reject', async (request, reply) => {
        const parsed = requestIdSchema.safeParse(request.params);

        if (!parsed.success) {
            return reply.code(400).send({
                error: 'Invalid request ID',
            });
        }

        try {
            const rejected = await rejectFriendRequest(
                parsed.data.id,
                request.userId!,
            );

            if (!rejected) {
                return reply.code(404).send({
                    error: 'Pending friend request not found',
                });
            }

            return reply.code(200).send({
                status: 'request_rejected',
            });

        } catch (error) {
            request.log.error(error, 'Could not reject friend request');

            return reply.code(500).send({
                error: 'Could not reject friend request',
            });
        }
    });

    // 6. Cancel an outgoing friend request

    app.delete('/requests/:id', async (request, reply) => {
        const parsed = requestIdSchema.safeParse(request.params);

        if (!parsed.success) {
            return reply.code(400).send({
                error: 'Invalid request ID',
            });
        }

        try {
            const cancelled = await cancelFriendRequest(
                parsed.data.id,
                request.userId!,
            );

            if (!cancelled) {
                return reply.code(404).send({
                    error: 'Pending outgoing request not found',
                });
            }

            return reply.code(200).send({
                status: 'request_cancelled',
            });

        } catch (error) {
            request.log.error(error, 'Could not cancel friend request');

            return reply.code(500).send({
                error: 'Could not cancel friend request',
            });
        }
    });

    // 7. Get the current user's friends

    app.get('/', async (request, reply) => {
        try {
            const friends = await getFriends(request.userId!);

            return reply.code(200).send({
                friends,
            });

        } catch (error) {
            request.log.error(error, 'Could not fetch friends');

            return reply.code(500).send({
                error: 'Could not fetch friends',
            });
        }
    });

    // 8. Remove an existing friend

    app.delete('/:id', async (request, reply) => {
        const parsed = friendIdSchema.safeParse(request.params);

        if (!parsed.success) {
            return reply.code(400).send({
                error: 'Invalid friend ID',
            });
        }

        try {
            const removed = await removeFriend(
                request.userId!,
                parsed.data.id,
            );

            if (!removed) {
                return reply.code(404).send({
                    error: 'Friendship not found',
                });
            }

            return reply.code(200).send({
                status: 'friend_removed',
            });

        } catch (error) {
            request.log.error(error, 'Could not remove friend');

            return reply.code(500).send({
                error: 'Could not remove friend',
            });
        }
    });
};

export default friendRoutes;
