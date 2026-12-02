
import { readFile } from 'node:fs/promises';
import { sql } from './client.js';

const runMigration = async () => {
console.log('Starting database migration...');

// Create migration tracking table
await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
    id SERIAL PRIMARY KEY,
    migration_name TEXT NOT NULL UNIQUE,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
`;

const migrationName = '001_initial_schema';

// Check whether this migration was already applied
const existing = await sql`
    SELECT id
    FROM schema_migrations
    WHERE migration_name = ${migrationName}
`;

if (existing.length > 0) {
    console.log('Initial schema already applied.');
    return;
}

// Read the SQL schema file
const schema = await readFile(
    new URL('./schema.sql', import.meta.url),
    'utf8'
);

// Split the schema into individual SQL statements
const statements = schema
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);

console.log(`Executing ${statements.length} SQL statements...`);

// Execute each statement separately
for (const statement of statements) {
    await sql.query(statement);
}

// Record successful migration
await sql`
    INSERT INTO schema_migrations (migration_name)
    VALUES (${migrationName})
`;

console.log('Initial schema applied successfully.');
};

runMigration().catch((error) => {
console.error('Migration failed:', error);
process.exit(1);
});
