
import { sql } from '../src/database/client.js';

async function main() {
    const duplicates = await sql`
        SELECT
            LEAST(sender_id, recipient_id) AS user_a,
            GREATEST(sender_id, recipient_id) AS user_b,
            COUNT(*) AS duplicate_count
        FROM friend_requests
        WHERE status = 'pending'
        GROUP BY
            LEAST(sender_id, recipient_id),
            GREATEST(sender_id, recipient_id)
        HAVING COUNT(*) > 1
    `;

    console.log('\n--- DUPLICATE PENDING FRIEND REQUESTS ---\n');

    if (duplicates.length === 0) {
        console.log('No duplicates found. Database is clean.');
    } else {
        console.table(duplicates);
        console.log('Duplicates found! Review these records before migration.');
    }
}

main().catch((error) => {
    console.error('Duplicate check failed:', error);
    process.exitCode = 1;
});
