const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('./server');

test('E2E: Full Authentication and Theme Flow', async (t) => {
    // 1. Unauthenticated access to / should redirect to /login
    await t.test('Unauthenticated access redirects to /login', async () => {
        const response = await request(app).get('/');
        assert.strictEqual(response.status, 302);
        assert.strictEqual(response.headers.location, '/login');
    });

    // 2. Login page should have dark theme styles
    await t.test('Login page has dark theme styles', async () => {
        const response = await request(app).get('/login');
        assert.strictEqual(response.status, 200);
        assert.ok(response.text.includes('background-color: #1a1a1a'));
        assert.ok(response.text.includes('color: white'));
    });

    // 3. Successful login redirects to /
    let sessionCookie;
    await t.test('Successful login redirects to /', async () => {
        const response = await request(app)
            .post('/login')
            .send('username=admin&password=password123');
        
        assert.strictEqual(response.status, 302);
        assert.strictEqual(response.headers.location, '/');
        sessionCookie = response.headers['set-cookie'];
    });

    // 4. Authenticated access to / shows dashboard and logout button
    await t.test('Authenticated access shows dashboard with dark theme', async () => {
        const response = await request(app)
            .get('/')
            .set('Cookie', sessionCookie);
        
        assert.strictEqual(response.status, 200);
        assert.ok(response.text.includes('Hybrid Memory Dashboard'));
        assert.ok(response.text.includes('Logout'));
        assert.ok(response.text.includes('background-color: #1a1a1a'));
        assert.ok(response.text.includes('background: #2a2a2a')); // Tables
    });

    // 5. Logout redirects to /login and clears session
    await t.test('Logout redirects to /login', async () => {
        const response = await request(app)
            .get('/logout')
            .set('Cookie', sessionCookie);
        
        assert.strictEqual(response.status, 302);
        assert.strictEqual(response.headers.location, '/login');

        // Verify session is cleared by trying to access / again
        const followUp = await request(app)
            .get('/')
            .set('Cookie', sessionCookie);
        assert.strictEqual(followUp.status, 302);
        assert.strictEqual(followUp.headers.location, '/login');
    });
});
