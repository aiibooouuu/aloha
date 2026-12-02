
import type {
  FastifyReply,
  FastifyRequest,
} from 'fastify';

import { validateSession } from './session.js';

declare module 'fastify' {
  interface FastifyRequest {
    userId: string | null;
  }
}

// Attach authenticated user information to each request
export const authenticate = async (
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> => {
  request.userId = null;

  const authorization = request.headers.authorization;

  if (!authorization) {
    reply.code(401).send({
      error: 'Authentication required',
    });
    return;
  }

  // Expected format: Bearer <session-token>
  const [scheme, token, ...extra] = authorization.split(' ');

  if (
    scheme !== 'Bearer' ||
    !token ||
    extra.length > 0
  ) {
    reply.code(401).send({
      error: 'Invalid authorization header',
    });
    return;
  }

  try {
    const session = await validateSession(token);

    if (!session) {
      reply.code(401).send({
        error: 'Invalid or expired session',
      });
      return;
    }

    request.userId = session.userId;
  } catch (error) {
    request.log.error(error, 'Session validation failed');

    reply.code(503).send({
      error: 'Authentication service unavailable',
    });
  }
};
