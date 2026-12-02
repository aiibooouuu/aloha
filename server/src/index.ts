
import Fastify from 'fastify';
import { config } from './config.js';
import { sql } from './database/client.js';
import authRoutes from './auth/routes.js';
import friendRoutes from './friends/routes.js';
import presenceRoutes from './presence/routes.js';
import sendRoutes from './sends/routes.js';
import backupRoutes from './backups/routes.js';
import recoveryRoutes from './recovery/routes.js';

const app = Fastify({
  logger: true,
});
app.register(authRoutes, { prefix: '/auth' });
await app.register(friendRoutes, { prefix: '/friends' });
await app.register(presenceRoutes, { prefix: '/presence' });
app.register(sendRoutes, { prefix: '/sends' });
app.register(backupRoutes, { prefix: '/backups' });
app.register(recoveryRoutes, { prefix: '/recovery' });
// Server health
app.get('/health', async () => {
  return {
    status: 'ok',
    service: 'aloha-v3-server',
    version: 3,
  };
});

// Database health
app.get('/health/db', async (_request, reply) => {
  try {
    const result = await sql`SELECT NOW() AS current_time`;

    return {
      status: 'ok',
      database: 'connected',
      timestamp: result[0].current_time,
    };
  } catch (error) {
    app.log.error(error, 'Database health check failed');

    return reply.code(503).send({
      status: 'error',
      database: 'disconnected',
    });
  }
});


app.get('/health/db/tables', async (_request, reply) => {
  try {
    const result = await sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `;

    return {
      status: 'ok',
      tables: result.map((row) => row.table_name),
      count: result.length,
    };
  } catch (error) {
    app.log.error(error, 'Table verification failed');

    return reply.code(503).send({
      status: 'error',
      message: 'Could not verify database tables',
    });
  }
});



const start = async () => {
  try {
    await app.listen({
      port: config.port,
      host: config.host,
    });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

start();
