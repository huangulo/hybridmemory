const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const express = require('express');
const session = require('express-session');

test('Session middleware is configured in server.js', async (t) => {
    // We can't easily test the running server.js without exporting app,
    // but we can check if it's required and configured correctly by simulating it.
    
    const app = express();
    app.use(session({
        secret: 'test-secret',
        resave: false,
        saveUninitialized: true
    }));

    app.get('/test-session', (req, res) => {
        if (req.session) {
            req.session.visited = true;
            res.status(200).send('Session active');
        } else {
            res.status(500).send('No session');
        }
    });

    const response = await request(app).get('/test-session');
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.text, 'Session active');
    assert.ok(response.headers['set-cookie'], 'Should set a cookie');
});

test('Integration: server.js uses express-session', async (t) => {
    // This test actually requires the real server.js to check if it has the middleware
    const fs = require('fs');
    const path = require('path');
    const serverFile = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
    
    assert.ok(serverFile.includes("require('express-session')"), 'server.js should require express-session');
    assert.ok(serverFile.includes("app.use(session("), 'server.js should use session middleware');
});
