
import type {
  FastifyReply,
  FastifyRequest,
} from 'fastify';

import { validateRecoverySession } from './session.js';

declare module 'fastify' {
  interface FastifyRequest {
    recoveryUserId: string | null;
  }
}

// Authenticate restricted recovery sessions only.
export const authenticateRecovery = async (
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> => {
  request.recoveryUserId = null;

  const authorization = request.headers.authorization;

  if (!authorization) {
    reply.code(401).send({
      error: 'Recovery authentication required',
    });
    return;
  }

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
    const session = await validateRecoverySession(token);

    if (!session) {
      reply.code(401).send({
        error: 'Invalid or expired recovery session',
      });
      return;
    }

    request.recoveryUserId = session.userId;
  } catch (error) {
    request.log.error(
      error,
      'Recovery session validation failed'
    );

    reply.code(503).send({
      error: 'Recovery authentication service unavailable',
    });
  }
};
