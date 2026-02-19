require('dotenv').config();
const express = require('express');
const axios = require('axios');
const session = require('express-session');
const bodyParser = require('body-parser');
const app = express();
const port = process.env.PORT || 3334;

// Credentials
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'password';

// Configure session
app.use(session({
    secret: process.env.SESSION_SECRET || 'hybrid-memory-secret-123',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false } // Set to true if using https
}));

app.use(bodyParser.urlencoded({ extended: true }));

// Auth Middleware
function requireAuth(req, res, next) {
    if (req.session && req.session.user) {
        next();
    } else {
        res.redirect('/login');
    }
}

// The source of truth (Pangolin API)
const FACTS_API_URL = process.env.FACTS_API_URL || 'http://100.90.129.100:3000/api/facts';
const VECTORS_API_URL = process.env.VECTORS_API_URL || 'http://100.90.129.100:3000/api/vectors';

// Helper to format timestamp
function formatDate(unix) {
    if (!unix) return '-';
    const date = new Date(unix * 1000); 
    return date.toLocaleString();
}

function formatVectorDate(ms) {
    if (!ms) return '-';
    const date = new Date(ms); 
    return date.toLocaleString();
}

app.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    const error = req.query.error ? '<p style="color: #ff4a4a; text-align: center;">Invalid credentials</p>' : '';
    res.send(\`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Login - Hybrid Memory Dashboard</title>
            <style>
                body {
                    background-color: #1a1a1a;
                    color: white;
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    height: 100vh;
                    margin: 0;
                }
                .login-container {
                    background-color: #2a2a2a;
                    padding: 40px;
                    border-radius: 8px;
                    box-shadow: 0 4px 15px rgba(0,0,0,0.5);
                    width: 300px;
                }
                h1 { text-align: center; color: #4a9eff; margin-bottom: 30px; }
                input {
                    width: 100%;
                    padding: 10px;
                    margin: 10px 0;
                    border-radius: 4px;
                    border: 1px solid #444;
                    background-color: #333;
                    color: white;
                    box-sizing: border-box;
                }
                button {
                    width: 100%;
                    padding: 10px;
                    margin-top: 20px;
                    border-radius: 4px;
                    border: none;
                    background-color: #4a9eff;
                    color: white;
                    font-weight: bold;
                    cursor: pointer;
                }
                button:hover { background-color: #357abd; }
            </style>
        </head>
        <body>
            <div class="login-container">
                <h1>Login</h1>
                \${error}
                <form action="/login" method="POST">
                    <input type="text" name="username" placeholder="Username" required>
                    <input type="password" name="password" placeholder="Password" required>
                    <button type="submit">Sign In</button>
                </form>
            </div>
        </body>
        </html>
    \`);
});

app.post('/login', (req, res) => {
    const { username, password } = req.body;
    if (username === ADMIN_USER && password === ADMIN_PASS) {
        req.session.user = username;
        res.redirect('/');
    } else {
        res.redirect('/login?error=1');
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

app.get('/', requireAuth, async (req, res) => {
    try {
        const [factsRes, vectorsRes] = await Promise.all([
            axios.get(FACTS_API_URL).catch(e => ({ data: [] })),
            axios.get(VECTORS_API_URL).catch(e => ({ data: [] }))
        ]);

        const facts = factsRes.data || [];
        const vectors = vectorsRes.data || [];
        
        let factsRows = facts.map(row => \`
            <tr>
                <td style="border: 1px solid #444; padding: 12px;">\${row.id}</td>
                <td style="border: 1px solid #444; padding: 12px;">
                    <span style="font-weight:bold; color:#4a9eff;">\${row.entity}</span>
                </td>
                <td style="border: 1px solid #444; padding: 12px;">\${row.attribute}</td>
                <td style="border: 1px solid #444; padding: 12px;">\${row.value}</td>
                <td style="border: 1px solid #444; padding: 12px;">
                    <span style="background:#333; color: #4a9eff; padding:2px 6px; border-radius:4px; font-size:0.9em; border: 1px solid #4a9eff;">\${row.category || 'gen'}</span>
                </td>
                <td style="border: 1px solid #444; padding: 12px;">\${row.ttl_tier || '-'}</td>
                <td style="border: 1px solid #444; padding: 12px; font-size:0.85em; color:#aaa;">\${formatDate(row.created_at)}</td>
            </tr>
        \`).join('');

        let vectorsRows = vectors.map((row, index) => {
             const meta = row.metadata || {};
             const text = row.text || meta.text || JSON.stringify(row);
             const category = meta.category || 'gen';
             const source = meta.source || '-';
             const created = meta.created_at || Date.now();

             return \`
            <tr>
                <td style="border: 1px solid #444; padding: 12px;">\${index + 1}</td>
                <td style="border: 1px solid #444; padding: 12px; font-family:monospace; font-size: 0.9em;">
                    \${text.length > 80 ? text.substring(0, 80) + '...' : text}
                </td>
                <td style="border: 1px solid #444; padding: 12px;">
                    <span style="background:#333; color: #bb86fc; padding:2px 6px; border-radius:4px; font-size:0.9em; border: 1px solid #bb86fc;">\${category}</span>
                </td>
                <td style="border: 1px solid #444; padding: 12px;">\${source}</td>
                <td style="border: 1px solid #444; padding: 12px; font-size:0.85em; color:#aaa;">\${formatVectorDate(created)}</td>
            </tr>
            \`;
        }).join('');

        const html = \`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Hybrid Memory Dashboard</title>
                <style>
                    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; background-color: #1a1a1a; color: #e0e0e0; }
                    .header { background-color: #222; padding: 20px 40px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #333; }
                    .header h1 { margin: 0; font-size: 24px; color: #4a9eff; }
                    .container { padding: 40px; }
                    h2 { color: #4a9eff; margin-top: 40px; border-bottom: 1px solid #333; padding-bottom: 10px; }
                    table { width: 100%; border-collapse: collapse; background: #2a2a2a; box-shadow: 0 4px 6px rgba(0,0,0,0.3); margin-bottom: 20px; border-radius: 8px; overflow: hidden; }
                    th { background-color: #333; color: #4a9eff; padding: 15px; text-align: left; border-bottom: 2px solid #444; }
                    tr:nth-child(even) { background-color: #2e2e2e; }
                    tr:hover { background-color: #353535; }
                    .badge { background: #4a9eff; color: white; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; }
                    .logout-btn { background-color: #ff4a4a; color: white; text-decoration: none; padding: 8px 16px; border-radius: 4px; font-weight: bold; font-size: 0.9em; }
                    .logout-btn:hover { background-color: #d43f3f; }
                </style>
                <meta http-equiv="refresh" content="30">
            </head>
            <body>
                <div class="header">
                    <h1>🧠 Hybrid Memory Dashboard <span class="badge">System</span></h1>
                    <a href="/logout" class="logout-btn">Logout</a>
                </div>
                
                <div class="container">
                    <p style="color: #888;">Connected to Core API (\${FACTS_API_URL})</p>

                    <h2>Structured Facts (SQLite)</h2>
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
                            \${factsRows || '<tr><td colspan="7" style="text-align:center; padding: 20px;">No facts found.</td></tr>'}
                        </tbody>
                    </table>

                    <h2>Semantic Vectors (LanceDB)</h2>
                    <table>
                        <thead>
                            <tr>
                                <th width="5%">#</th>
                                <th width="50%">Memory Content (Text)</th>
                                <th width="10%">Category</th>
                                <th width="15%">Source</th>
                                <th width="20%">Created</th>
                            </tr>
                        </thead>
                        <tbody>
                            \${vectorsRows || '<tr><td colspan="5" style="text-align:center; padding: 20px;">No vector memories found.</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </body>
            </html>
        \`;
        res.send(html);
    } catch (err) {
        res.status(500).send(\`
            <div style="background-color: #1a1a1a; color: white; height: 100vh; padding: 40px; font-family: sans-serif;">
                <h1 style="color: #ff4a4a;">Connection Error</h1>
                <p>Could not fetch data from Core API.</p>
                <pre style="background: #2a2a2a; padding: 20px; border-radius: 4px; color: #ccc;">\${err.message}</pre>
                <a href="/logout" style="color: #4a9eff;">Logout</a>
            </div>
        \`);
    }
});

module.exports = app;

if (require.main === module) {
    app.listen(port, '0.0.0.0', () => {
        console.log(\`Remote Memory Viewer running at http://0.0.0.0:\${port}\`);
    });
}
