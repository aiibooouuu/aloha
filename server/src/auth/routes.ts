
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { createChallenge } from './challenge.js';
import { verifyAuthChallenge } from './verify.js';
import { getIdentity, registerIdentity } from './identity.js';
import { createSession, revokeSession } from './session.js';
import { authenticate } from './middleware.js';

// Request validation schemas

const challengeSchema = z.object({
    deviceId: z.string().regex(/^aloha_[0-9a-fA-F]{32}$/),
});

const registerSchema = z.object({
    deviceId: z.string(),
    displayName: z.string().trim().min(1).max(50),
    blobtarSeed: z.string().min(1).max(256),
    x25519PublicKey: z.string().regex(/^[0-9a-fA-F]{64}$/),
    ed25519PublicKey: z.string().regex(/^[0-9a-fA-F]{64}$/),
    challenge: z.string().regex(/^[0-9a-fA-F]{64}$/),
    signature: z.string().regex(/^[0-9a-fA-F]{128}$/),
});

const verifySchema = z.object({
    deviceId: z.string().regex(/^aloha_[0-9a-fA-F]{32}$/),
    challenge: z.string().regex(/^[0-9a-fA-F]{64}$/),
    signature: z.string().regex(/^[0-9a-fA-F]{128}$/),
});

const authRoutes: FastifyPluginAsync = async (app) => {

    // 1. Generate an authentication challenge

    app.post('/challenge', async (request, reply) => {
        const parsed = challengeSchema.safeParse(request.body);

        if (!parsed.success) {
            return reply.code(400).send({
                error: 'Invalid device ID',
            });
        }

        const result = createChallenge(parsed.data.deviceId);

        return reply.code(200).send(result);
    });

    // 2. Register a new device identity

    app.post('/register', async (request, reply) => {
        const parsed = registerSchema.safeParse(request.body);

        if (!parsed.success) {
            return reply.code(400).send({
                error: 'Invalid registration data',
            });
        }

        const {
            deviceId,
            displayName,
            blobtarSeed,
            x25519PublicKey,
            ed25519PublicKey,
            challenge,
            signature,
        } = parsed.data;

        // Verify proof of ownership of the Ed25519 private key

        const isVerified = verifyAuthChallenge({
            deviceId,
            challenge,
            signature,
            ed25519PublicKey,
        });

        if (!isVerified) {
            return reply.code(401).send({
                error: 'Identity verification failed',
            });
        }

        try {
            const identity = await registerIdentity({
                deviceId,
                displayName,
                blobtarSeed,
                x25519PublicKey,
                ed25519PublicKey,
            });

            return reply.code(201).send({
                status: 'registered',
                deviceId: identity.id,
                displayName: identity.display_name,
            });

        } catch (error) {
            app.log.error(error, 'Identity registration failed');

            const databaseError = error as { code?: string };

            if (databaseError.code === '23505') {
                return reply.code(409).send({
                    error: 'Device identity already exists',
                });
            }

            if (error instanceof Error && error.message.startsWith('Invalid')) {
                return reply.code(400).send({
                    error: error.message,
                });
            }

            return reply.code(500).send({
                error: 'Could not register device',
            });
        }
    });

    // 3. Authenticate an existing device and create a session

    app.post('/verify', async (request, reply) => {
        const parsed = verifySchema.safeParse(request.body);

        if (!parsed.success) {
            return reply.code(400).send({
                error: 'Invalid authentication data',
            });
        }

        const { deviceId, challenge, signature } = parsed.data;

        try {
            // Always retrieve the trusted public key from Neon

            const identity = await getIdentity(deviceId);

            if (!identity) {
                return reply.code(401).send({
                    error: 'Unknown device identity',
                });
            }

            const isVerified = verifyAuthChallenge({
                deviceId,
                challenge,
                signature,
                ed25519PublicKey: identity.ed25519_public_key,
            });

            if (!isVerified) {
                return reply.code(401).send({
                    error: 'Authentication failed',
                });
            }

            // Create a new 30-day session

            const session = await createSession(identity.id);

            return reply.code(200).send({
                status: 'authenticated',
                deviceId: identity.id,
                displayName: identity.display_name,
                token: session.token,
                expiresAt: session.expiresAt.toISOString(),
            });

        } catch (error) {
            app.log.error(error, 'Authentication failed');

            return reply.code(500).send({
                error: 'Authentication service unavailable',
            });
        }
    });

    // 4. Get the currently authenticated device

    app.get('/me', {
        preHandler: authenticate,
    }, async (request, reply) => {
        try {
            if (!request.userId) {
                return reply.code(401).send({
                    error: 'Authentication required',
                });
            }

            const identity = await getIdentity(request.userId);

            if (!identity) {
                return reply.code(404).send({
                    error: 'Device identity not found',
                });
            }

            return reply.code(200).send({
                deviceId: identity.id,
                displayName: identity.display_name,
                x25519PublicKey: identity.x25519_public_key,
                ed25519PublicKey: identity.ed25519_public_key,
                blobtarSeed: identity.blobtar_seed,
            });

        } catch (error) {
            app.log.error(error, 'Could not retrieve authenticated identity');

            return reply.code(500).send({
                error: 'Could not retrieve account',
            });
        }
    });

    // 5. Logout and revoke the current session

    app.post('/logout', {
        preHandler: authenticate,
    }, async (request, reply) => {
        try {
            const authorization = request.headers.authorization;
            const token = authorization?.split(' ')[1];

            if (!token) {
                return reply.code(401).send({
                    error: 'Authentication required',
                });
            }

            const revoked = await revokeSession(token);

            if (!revoked) {
                return reply.code(401).send({
                    error: 'Session could not be revoked',
                });
            }

            return reply.code(200).send({
                status: 'logged_out',
            });

        } catch (error) {
            app.log.error(error, 'Logout failed');

            return reply.code(500).send({
                error: 'Could not log out',
            });
        }
    });
};

export default authRoutes;
