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

app.use(express.json());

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
app.listen(port, '0.0.0.0', () => {
    console.log(`Memory API Service running at http://0.0.0.0:${port}`);
});
