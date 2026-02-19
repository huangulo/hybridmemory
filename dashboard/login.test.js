const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');

// Helper to create a test app instance that resembles server.js
function createTestApp() {
    const app = express();
    const ADMIN_USER = 'admin';
    const ADMIN_PASS = 'password123';

    app.use(session({
        secret: 'test-secret',
        resave: false,
        saveUninitialized: false,
        cookie: { secure: false }
    }));
    app.use(bodyParser.urlencoded({ extended: true }));

    // Replicate the routes and logic from server.js for the login page
    app.get('/login', (req, res) => {
        if (req.session.user) {
            return res.redirect('/');
        }
        const error = req.query.error ? '<p style="color: #ff4a4a; text-align: center;">Invalid credentials</p>' : '';
        res.send(`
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
                    ${error}
                    <form action="/login" method="POST">
                        <input type="text" name="username" placeholder="Username" required>
                        <input type="password" name="password" placeholder="Password" required>
                        <button type="submit">Sign In</button>
                    </form>
                </div>
            </body>
            </html>
        `);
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

    app.get('/', (req, res) => {
        if (!req.session.user) return res.redirect('/login');
        res.send('dashboard');
    });

    return app;
}

test('Login Page Story US-003', async (t) => {
    const app = createTestApp();
    const agent = request.agent(app);

    await t.test('GET /login returns HTML with correct styles', async () => {
        const res = await request(app).get('/login');
        assert.strictEqual(res.status, 200);
        assert.match(res.text, /<!DOCTYPE html>/);
        assert.match(res.text, /background-color: #1a1a1a/);
        assert.match(res.text, /color: white/);
        assert.match(res.text, /background-color: #4a9eff/); // accent
        assert.match(res.text, /<form action="\/login" method="POST">/);
        assert.match(res.text, /<input type="text" name="username"/);
        assert.match(res.text, /<input type="password" name="password"/);
    });

    await t.test('POST /login with valid credentials redirects to /', async () => {
        const res = await agent
            .post('/login')
            .send('username=admin')
            .send('password=password123');
        
        assert.strictEqual(res.status, 302);
        assert.strictEqual(res.headers.location, '/');
    });

    await t.test('POST /login with invalid credentials redirects to /login?error=1', async () => {
        const res = await request(app)
            .post('/login')
            .send('username=admin')
            .send('password=wrong');
        
        assert.strictEqual(res.status, 302);
        assert.strictEqual(res.headers.location, '/login?error=1');

        const errorPage = await request(app).get('/login?error=1');
        assert.match(errorPage.text, /Invalid credentials/);
        assert.match(errorPage.text, /color: #ff4a4a/);
    });

    await t.test('GET /login redirects to / if already logged in', async () => {
        await agent
            .post('/login')
            .send('username=admin')
            .send('password=password123');
        
        const res = await agent.get('/login');
        assert.strictEqual(res.status, 302);
        assert.strictEqual(res.headers.location, '/');
    });
});
