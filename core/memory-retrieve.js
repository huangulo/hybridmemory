const Database = require('better-sqlite3');
const lancedb = require('@lancedb/lancedb');
const path = require('path');
const { generateEmbedding } = require('./lib/llm-client');

const FACTS_DB_PATH = path.join(__dirname, '../memory/db/facts.db');
const VECTORS_DB_PATH = path.join(__dirname, '../memory/vectors');

async function retrieveContext(query, limit = 5) {
    const db = new Database(FACTS_DB_PATH);
    const results = [];

    // 1. FTS5 / Keyword Search (SQLite) - Fast & Cheap
    // Simple logic: Split query into terms, search entity or value
    // For now, let's just do a LIKE search on entity/value for simplicity if FTS isn't strictly enforced yet.
    // Or use the FTS table if we made it.
    
    // Let's assume FTS table 'facts_fts' exists.
    try {
        console.log(`[Retrieve] Searching for: "${query}"`);
        // Sanitize query for FTS (remove special chars)
        const safeQuery = query.replace(/[^a-zA-Z0-9 ]/g, "");
        if (safeQuery.length > 2) {
            console.log(`[Retrieve] FTS Query: "${safeQuery}"`);
            const ftsQuery = `
                SELECT rowid, entity, attribute, value FROM facts_fts 
                WHERE facts_fts MATCH ? 
                ORDER BY rank LIMIT 3
            `;
            const rows = db.prepare(ftsQuery).all(safeQuery); // OR matches
            console.log(`[Retrieve] FTS Found: ${rows.length} rows.`);
            rows.forEach(r => {
                results.push({
                    source: 'sqlite-fts',
                    content: `[FACT] ${r.entity} ${r.attribute}: ${r.value}`,
                    score: 1.0 // Artificial high score for exact matches
                });
            });
        }
    } catch (e) {
        console.log(`[Retrieve] FTS Failed: ${e.message}`);
        // Fallback if FTS fails or table missing
        const likeQuery = `
            SELECT entity, attribute, value FROM facts 
            WHERE entity LIKE ? OR value LIKE ? 
            LIMIT 3
        `;
        const wildcard = `%${query}%`;
        const rows = db.prepare(likeQuery).all(wildcard, wildcard);
        console.log(`[Retrieve] LIKE Found: ${rows.length} rows.`);
        rows.forEach(r => {
            results.push({
                source: 'sqlite-like',
                content: `[FACT] ${r.entity} ${r.attribute}: ${r.value}`,
                score: 0.9
            });
        });
    }
    
    // Update 'last_accessed' for retrieved facts (TTL refresh)
    // Skipped for brevity, but would go here.

    // 2. Vector Search (LanceDB) - Semantic
    try {
        console.log(`[Retrieve] Vector Search starting...`);
        const vectorDb = await lancedb.connect(VECTORS_DB_PATH);
        const table = await vectorDb.openTable('memories');
        
        const queryVector = await generateEmbedding(query);
        const vectorResults = await table.search(queryVector).limit(limit).toArray();
        console.log(`[Retrieve] Vector Found: ${vectorResults.length} results.`);
        
        vectorResults.forEach(r => {
            // Avoid duplicates from SQLite (naive check)
            if (!results.find(existing => existing.content.includes(r.text))) {
                results.push({
                    source: 'lancedb',
                    content: `[MEM] ${r.text}`,
                    score: 0.8 // Lower confidence than exact fact
                });
            }
        });
    } catch (e) {
        console.log(`[Retrieve] Vector Failed: ${e.message}`);
        // Table might not exist yet
    }

    db.close();
    
    // Return formatted string for context injection
    return results.map(r => r.content).join('\n');
}

// CLI usage
if (require.main === module) {
    const query = process.argv[2];
    if (!query) {
        console.error("Usage: node memory-retrieve.js 'Question'");
        process.exit(1);
    }
    retrieveContext(query).then(console.log).catch(console.error);
}

module.exports = { retrieveContext };
