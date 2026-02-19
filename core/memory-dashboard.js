const express = require('express');
const Database = require('better-sqlite3');
const lancedb = require('@lancedb/lancedb');
const path = require('path');

const app = express();
const port = 3000;
const dbPath = path.join(__dirname, '../memory/db/facts.db');
const vectorsPath = path.join(__dirname, '../memory/vectors');

// Connect to existing database
const db = new Database(dbPath);

// Helper to format timestamp
function formatDate(unix) {
    if (!unix) return '-';
    // If it's a huge number (ms) or small (seconds), handle both if needed. 
    // Usually unixepoch returns seconds.
    const date = new Date(unix * 1000); 
    return date.toLocaleString();
}

app.get('/', (req, res) => {
    try {
        // Query the 'facts' table with correct schema
        const query = `
            SELECT id, entity, attribute, value, category, ttl_tier, created_at 
            FROM facts 
            ORDER BY id DESC
        `;
        const rows = db.prepare(query).all();
        
        let tableRows = rows.map(row => `
            <tr>
                <td style="border: 1px solid #ddd; padding: 8px;">${row.id}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">
                    <span style="font-weight:bold; color:#2c3e50;">${row.entity}</span>
                </td>
                <td style="border: 1px solid #ddd; padding: 8px;">${row.attribute}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">${row.value}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">
                    <span style="background:#e0f7fa; padding:2px 6px; border-radius:4px; font-size:0.9em;">${row.category || 'gen'}</span>
                </td>
                <td style="border: 1px solid #ddd; padding: 8px;">${row.ttl_tier || '-'}</td>
                <td style="border: 1px solid #ddd; padding: 8px; font-size:0.85em; color:#666;">${formatDate(row.created_at)}</td>
            </tr>
        `).join('');

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Memory Dashboard</title>
                <style>
                    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 40px; background-color: #f4f4f9; }
                    h1 { color: #333; border-bottom: 2px solid #4CAF50; padding-bottom: 10px; }
                    table { width: 100%; border-collapse: collapse; background: white; box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
                    th { background-color: #4CAF50; color: white; padding: 12px; text-align: left; }
                    td { border-bottom: 1px solid #eee; }
                    tr:nth-child(even) { background-color: #f9f9f9; }
                    tr:hover { background-color: #f1f1f1; }
                </style>
                <!-- Refresh every 30s to see updates -->
                <meta http-equiv="refresh" content="30">
            </head>
            <body>
                <h1>🧠 Hybrid Memory Dashboard</h1>
                <table>
                    <thead>
                        <tr>
                            <th width="5%">ID</th>
                            <th width="15%">Entity</th>
                            <th width="15%">Attribute</th>
                            <th width="35%">Value</th>
                            <th width="10%">Category</th>
                            <th width="10%">TTL</th>
                            <th width="10%">Created</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tableRows || '<tr><td colspan="7" style="text-align:center; padding: 20px;">No memories found.</td></tr>'}
                    </tbody>
                </table>
            </body>
            </html>
        `;
        res.send(html);
    } catch (err) {
        res.status(500).send("Database Error: " + err.message);
    }
});

// JSON API endpoint for remote fetching
app.get('/api/facts', (req, res) => {
    try {
        const rows = db.prepare("SELECT * FROM facts ORDER BY id DESC").all();
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// JSON API for vectors
app.get('/api/vectors', async (req, res) => {
    try {
        const db = await lancedb.connect(vectorsPath);
        const table = await db.openTable('memories');
        const results = await table.query().limit(50).toArray();
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Start server
app.listen(port, () => {
    console.log(`Memory Dashboard running at http://localhost:${port}`);
});
