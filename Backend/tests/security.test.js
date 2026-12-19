const { startTestServer, createUser, waitFor, expectNoEvent } = require('./helpers');

// Regression tests for the findings from the Code0 Security Reviewer (see README, task 4).

let t;
beforeAll(async () => {
  t = await startTestServer(__filename);
});
afterEach(() => t.reset());
afterAll(() => t.stop());

async function online(user) {
  const socket = t.connect(user.token);
  await waitFor(socket, 'online-users');
  return socket;
}

describe('security', () => {
  it('does not let a user join someone else\'s private room', async () => {
    const alice = await createUser(t.api);
    const bob = await createUser(t.api);
    const mallory = await createUser(t.api);
    await t.api().post('/api/contact/add').set(alice.auth).send({ email: bob.email }).expect(201);
    const chatId = (await t.api().get(`/api/chat/${bob.id}`).set(alice.auth)).body.chatId;

    await online(alice);
    const bobSocket = await online(bob);
    const malSocket = await online(mallory);

    // attacker asks to join Bob's personal room and the chat room
    malSocket.emit('join-chat', `user:${bob.id}`);
    malSocket.emit('join-chat', chatId);
    await new Promise((resolve) => setTimeout(resolve, 100));

    const toBob = waitFor(bobSocket, 'receive-message');
    const notMallory = expectNoEvent(malSocket, 'receive-message');
    await t.api().post('/api/message/send').set(alice.auth).send({ chatId, text: 'private' }).expect(201);
    expect((await toBob).text).toBe('private');
    await notMallory;
  });

  it('does not list every user to someone who is not logged in', async () => {
    await createUser(t.api);
    await t.api().get('/api/auth/').expect(404);
  });

  it('ignores malformed typing events instead of crashing', async () => {
    const alice = await createUser(t.api);
    const bob = await createUser(t.api);
    const aliceSocket = await online(alice);
    const bobSocket = await online(bob);

    aliceSocket.emit('typing', null);
    aliceSocket.emit('stop-typing', null);
    aliceSocket.emit('typing', 'nonsense');
    aliceSocket.emit('typing', { to: { $ne: 1 } });
    await new Promise((resolve) => setTimeout(resolve, 100));

    // server is still alive and still relays a valid event
    const typing = waitFor(bobSocket, 'typing');
    aliceSocket.emit('typing', { to: bob.id, chatId: 'c1' });
    expect(await typing).toEqual({ from: alice.id, chatId: 'c1' });
  });
});
