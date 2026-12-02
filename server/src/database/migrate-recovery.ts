
import { readFile } from 'node:fs/promises';
import { sql } from './client.js';

const runMigration = async () => {
  console.log('Starting recovery migration...');

  const migrationName = '004_recovery';

  // Check whether migration was already applied
  const existing = await sql`
    SELECT id
    FROM schema_migrations
    WHERE migration_name = ${migrationName}
  `;

  if (existing.length > 0) {
    console.log('Recovery migration already applied.');
    return;
  }

  // Read the recovery SQL file
  const schema = await readFile(
    new URL('./004_recovery.sql', import.meta.url),
    'utf8'
  );

  // Split into individual SQL statements
  const statements = schema
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);

  console.log(`Executing ${statements.length} SQL statements...`);

  for (const statement of statements) {
    await sql.query(statement);
  }

  // Record successful migration
  await sql`
    INSERT INTO schema_migrations (migration_name)
    VALUES (${migrationName})
  `;

  console.log('Recovery migration applied successfully.');
};

runMigration().catch((error) => {
  console.error('Recovery migration failed:', error);
  process.exit(1);
});
