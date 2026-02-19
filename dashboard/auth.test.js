const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');

// We'll create a small mock of the app for testing the auth logic
function createApp() {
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

    function requireAuth(req, res, next) {
        if (req.session && req.session.user) {
            next();
        } else {
            res.redirect('/login');
        }
    }

    app.get('/login', (req, res) => {
        res.send('login page');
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

    app.get('/', requireAuth, (req, res) => {
        res.send('dashboard');
    });

    return app;
}

test('Auth flow', async (t) => {
    const app = createApp();
    const agent = request.agent(app);

    await t.test('Unauthenticated access redirects to /login', async () => {
        const res = await request(app).get('/');
        assert.strictEqual(res.status, 302);
        assert.strictEqual(res.headers.location, '/login');
    });

    await t.test('Login with valid credentials works', async () => {
        const res = await agent
            .post('/login')
            .send('username=admin')
            .send('password=password123');
        
        assert.strictEqual(res.status, 302);
        assert.strictEqual(res.headers.location, '/');

        const dashboardRes = await agent.get('/');
        assert.strictEqual(dashboardRes.status, 200);
        assert.match(dashboardRes.text, /dashboard/);
    });

    await t.test('Login with invalid credentials fails', async () => {
        const res = await request(app)
            .post('/login')
            .send('username=admin')
            .send('password=wrong');
        
        assert.strictEqual(res.status, 302);
        assert.strictEqual(res.headers.location, '/login?error=1');
    });

    await t.test('Logout clears session', async () => {
        // First login
        await agent
            .post('/login')
            .send('username=admin')
            .send('password=password123');
        
        // Then logout
        const logoutRes = await agent.get('/logout');
        assert.strictEqual(logoutRes.status, 302);
        assert.strictEqual(logoutRes.headers.location, '/login');

        // Verify dashboard is no longer accessible
        const dashboardRes = await agent.get('/');
        assert.strictEqual(dashboardRes.status, 302);
        assert.strictEqual(dashboardRes.headers.location, '/login');
    });
});
