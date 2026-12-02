
import { readFile } from 'node:fs/promises';
import { sql } from './client.js';

const runMigration = async () => {
    console.log('Starting friend request migration...');

    const migrationName = '003_friend_request_pair';

    const existing = await sql`
        SELECT id
        FROM schema_migrations
        WHERE migration_name = ${migrationName}
    `;

    if (existing.length > 0) {
        console.log('Friend request migration already applied.');
        return;
    }

    const schema = await readFile(
        new URL('./003_friend_request_pair.sql', import.meta.url),
        'utf8'
    );

    const statements = schema
        .split(';')
        .map((statement) => statement.trim())
        .filter((statement) => statement.length > 0);

    for (const statement of statements) {
        await sql.query(statement);
    }

    await sql`
        INSERT INTO schema_migrations (migration_name)
        VALUES (${migrationName})
    `;

    console.log('Friend request migration applied successfully.');
};

runMigration().catch((error) => {
    console.error('Friend request migration failed:', error);
    process.exit(1);
});
