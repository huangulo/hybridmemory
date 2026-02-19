const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const axios = require('axios');

// Mock axios
const originalGet = axios.get;
axios.get = (url) => {
    if (url.includes('/api/facts')) return Promise.resolve({ data: [] });
    if (url.includes('/api/vectors')) return Promise.resolve({ data: [] });
    return Promise.reject(new Error('Not found'));
};

// Import the app logic (we'll need to mock the server.js somewhat or just test the live one if it exports)
// Since server.js doesn't export app, we might need to refactor it or just test against the running instance.
// But for a unit test, we'll try to recreate the routes or use the existing server.js if we can.

// For this specific task, let's create a test that verifies the requirements on the actual server.js content.
const fs = require('fs');
const path = require('path');
const serverContent = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');

test('Dashboard Theme and Logout Button Verification', async (t) => {
    await t.test('CSS contains dark theme colors', () => {
        assert.ok(serverContent.includes('background-color: #1a1a1a'), 'Body background should be #1a1a1a');
        assert.ok(serverContent.includes('color: #e0e0e0') || serverContent.includes('color: white'), 'Text should be light');
        assert.ok(serverContent.includes('background: #2a2a2a'), 'Tables/Cards should use #2a2a2a background');
    });

    await t.test('Logout button is present in HTML template', () => {
        assert.ok(serverContent.includes('<a href="/logout" class="logout-btn">Logout</a>'), 'Logout button should be present');
    });

    await t.test('Logout route is implemented', () => {
        assert.ok(serverContent.includes("app.get('/logout'"), 'Logout route should be defined');
        assert.ok(serverContent.includes("req.session.destroy()"), 'Logout should destroy session');
        assert.ok(serverContent.includes("res.redirect('/login')"), 'Logout should redirect to login');
    });
});

// Restore axios if needed (though this process will exit)
axios.get = originalGet;
