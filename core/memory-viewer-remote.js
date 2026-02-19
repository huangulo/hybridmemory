const express = require('express');
const axios = require('axios'); // We need axios or fetch
const app = express();
const port = 3334; // Using 3334 to avoid conflict with Antfarm (3333)

// The source of truth (Pangolin API)
const FACTS_API_URL = 'http://100.90.129.100:3000/api/facts';

// Helper to format timestamp
function formatDate(unix) {
    if (!unix) return '-';
    const date = new Date(unix * 1000); 
    return date.toLocaleString();
}

app.get('/', async (req, res) => {
    try {
        // Fetch data from Pangolin (.100)
        const response = await axios.get(FACTS_API_URL);
        const rows = response.data;
        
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
                <title>Remote Memory Viewer (Antfarm)</title>
                <style>
                    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 40px; background-color: #f4f4f9; }
                    h1 { color: #333; border-bottom: 2px solid #e91e63; padding-bottom: 10px; }
                    table { width: 100%; border-collapse: collapse; background: white; box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
                    th { background-color: #e91e63; color: white; padding: 12px; text-align: left; }
                    td { border-bottom: 1px solid #eee; }
                    tr:nth-child(even) { background-color: #f9f9f9; }
                    tr:hover { background-color: #f1f1f1; }
                    .badge { background: #333; color: white; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; }
                </style>
                <meta http-equiv="refresh" content="30">
            </head>
            <body>
                <h1>🧠 Hybrid Memory Viewer <span class="badge">Running on Antfarm (.230)</span></h1>
                <p>Fetching real-time data from Pangolin (.100)</p>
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
        res.status(500).send(`
            <h1>Connection Error</h1>
            <p>Could not fetch data from Pangolin (.100).</p>
            <pre>${err.message}</pre>
        `);
    }
});

app.listen(port, '0.0.0.0', () => {
    console.log(`Remote Memory Viewer running at http://0.0.0.0:${port}`);
});
