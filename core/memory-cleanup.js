const Database = require('better-sqlite3');
const path = require('path');

const FACTS_DB_PATH = path.join(__dirname, '../memory/db/facts.db');

function cleanup() {
    const db = new Database(FACTS_DB_PATH);
    const now = Math.floor(Date.now() / 1000); // Unix timestamp in seconds

    // TTL Definitions (in seconds)
    const TTL_MAP = {
        'session': 24 * 3600,       // 24 hours
        'active': 14 * 24 * 3600,   // 14 days
        'stable': 90 * 24 * 3600,   // 90 days
        'permanent': 9999999999     // Forever
    };

    console.log("Running memory cleanup...");

    // Delete expired items
    // Condition: last_accessed + ttl < now
    
    let deletedCount = 0;
    
    for (const [tier, seconds] of Object.entries(TTL_MAP)) {
        if (tier === 'permanent') continue;

        const stmt = db.prepare(`
            DELETE FROM facts 
            WHERE ttl_tier = ? AND (last_accessed + ?) < ?
        `);
        
        const info = stmt.run(tier, seconds, now);
        if (info.changes > 0) {
            console.log(`Pruned ${info.changes} expired '${tier}' memories.`);
            deletedCount += info.changes;
        }
    }

    if (deletedCount === 0) {
        console.log("No expired memories found.");
    }
    
    db.close();
}

if (require.main === module) {
    cleanup();
}
