const Database = require('better-sqlite3');
const lancedb = require('@lancedb/lancedb');
const path = require('path');
const { generateEmbedding, classifyAndExtract } = require('./lib/llm-client');

const FACTS_DB_PATH = path.join(__dirname, '../memory/db/facts.db');
const VECTORS_DB_PATH = path.join(__dirname, '../memory/vectors');

async function ingestMemory(text, source = 'manual') {
    console.log(`Ingesting: "${text.substring(0, 50)}..."`);

    // 1. Extract & Classify
    const extraction = await classifyAndExtract(text);
    if (!extraction.items || extraction.items.length === 0) {
        console.log("No significant memory extracted.");
        return;
    }

    const db = new Database(FACTS_DB_PATH);
    const vectorDb = await lancedb.connect(VECTORS_DB_PATH);
    
    // Ensure vector table exists
    let table;
    try {
        table = await vectorDb.openTable('memories');
    } catch (e) {
        // Create if missing. Note: LanceDB creates schema from first data usually, 
        // or we can force it. We'll use the first insert to define it.
        // Schema: vector (1536), text, metadata
    }

    const vectorEntries = [];

    // 2. Process Items
    const insertFact = db.prepare(`
        INSERT INTO facts (entity, attribute, value, category, ttl_tier, source)
        VALUES (@entity, @attribute, @value, @category, @ttl_tier, @source)
    `);

    for (const item of extraction.items) {
        // A. Store in SQLite (Structured)
        if (['fact', 'decision'].includes(item.type)) {
            try {
                insertFact.run({
                    entity: item.entity,
                    attribute: item.attribute,
                    value: item.value,
                    category: item.category,
                    ttl_tier: item.ttl_tier,
                    source: source
                });
                console.log(`Saved Fact: [${item.entity}] ${item.attribute} = ${item.value}`);
            } catch (err) {
                console.error("Fact insert error:", err.message);
            }
        }

        // B. Prepare for Vector Store (Semantic)
        // We embed the "Fact" string or the original concept
        const contentToEmbed = `${item.entity} ${item.attribute}: ${item.value}`;
        const embedding = await generateEmbedding(contentToEmbed);
        
        vectorEntries.push({
            vector: embedding,
            text: contentToEmbed,
            metadata: {
                type: item.type,
                category: item.category,
                ttl_tier: item.ttl_tier,
                source: source,
                created_at: Date.now()
            }
        });
    }

    // 3. Batch Insert Vectors
    if (vectorEntries.length > 0) {
        if (!table) {
            await vectorDb.createTable('memories', vectorEntries);
        } else {
            await table.add(vectorEntries);
        }
        console.log(`Saved ${vectorEntries.length} vector embeddings.`);
    }

    db.close();
}

// CLI usage
if (require.main === module) {
    const text = process.argv[2];
    if (!text) {
        console.error("Usage: node memory-ingest.js 'Text to remember'");
        process.exit(1);
    }
    ingestMemory(text).catch(console.error);
}

module.exports = { ingestMemory };
