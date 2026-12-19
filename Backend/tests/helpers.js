const http = require('http');
const path = require('path');
const mongoose = require('mongoose');
const request = require('supertest');
const { io: connectClient } = require('socket.io-client');

process.env.JWT_SECRET = 'test-secret-for-jest-only';

const createApp = require('../app');
const initSocket = require('../socket');

/**
 * Starts the real app (Express + Socket.IO) on a random port and connects
 * Mongoose to a database used only by this test file.
 */
async function startTestServer(testFile) {
  const dbName = `whatsup_test_${path.basename(testFile, '.test.js')}`;
  await mongoose.connect(process.env.TEST_MONGO_URI, { dbName });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = initSocket(httpServer, app);
  await new Promise((resolve) => httpServer.listen(0, resolve));
  const baseUrl = `http://127.0.0.1:${httpServer.address().port}`;

  const sockets = [];
  return {
    api: () => request(baseUrl),
    baseUrl,

    // a socket.io client logged in with a token
    connect(token) {
      const socket = connectClient(baseUrl, { auth: { token }, transports: ['websocket'], forceNew: true });
      sockets.push(socket);
      return socket;
    },

    async reset() {
      sockets.splice(0).forEach((s) => s.disconnect());
      await new Promise((resolve) => setTimeout(resolve, 50));
      const collections = await mongoose.connection.db.collections();
      await Promise.all(collections.map((c) => c.deleteMany({})));
    },

    async stop() {
      sockets.forEach((s) => s.disconnect());
      io.close();
      await new Promise((resolve) => httpServer.close(resolve));
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    },
  };
}

let counter = 0;

// signs up + logs in a user and returns { id, token, auth, name, email }
async function createUser(api, overrides = {}) {
  counter += 1;
  const body = {
    name: `User ${counter}`,
    email: `user${counter}@example.com`,
    password: 'secret123',
    ...overrides,
  };
  await api().post('/api/auth/signup').send(body).expect(201);
  const res = await api()
    .post('/api/auth/login')
    .send({ email: body.email, password: body.password })
    .expect(200);
  return {
    id: res.body.user_id,
    token: res.body.token,
    auth: { Authorization: `Bearer ${res.body.token}` },
    name: body.name,
    email: body.email,
  };
}

// resolves with the next `event` on `socket`, or rejects after `ms`
function waitFor(socket, event, ms = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out waiting for "${event}"`)), ms);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

// resolves if `event` does NOT arrive within `ms`
function expectNoEvent(socket, event, ms = 300) {
  return new Promise((resolve, reject) => {
    const handler = (data) => reject(new Error(`unexpected "${event}": ${JSON.stringify(data)}`));
    socket.on(event, handler);
    setTimeout(() => {
      socket.off(event, handler);
      resolve();
    }, ms);
  });
}

module.exports = { startTestServer, createUser, waitFor, expectNoEvent };
