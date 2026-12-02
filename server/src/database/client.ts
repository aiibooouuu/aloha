
import { neon } from '@neondatabase/serverless';
import { config } from '../config.js';

if (!config.databaseUrl) {
  throw new Error('DATABASE_URL is missing from the environment');
}

export const sql = neon(config.databaseUrl);
