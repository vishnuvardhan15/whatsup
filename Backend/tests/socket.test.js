const User = require('../model/user');
const { startTestServer, createUser, waitFor, expectNoEvent } = require('./helpers');

let t;
beforeAll(async () => {
  t = await startTestServer(__filename);
});
afterEach(() => t.reset());
afterAll(() => t.stop());

// connect and wait until the server has registered the socket
async function online(user) {
  const socket = t.connect(user.token);
  await waitFor(socket, 'online-users');
  return socket;
}

describe('connection', () => {
  it('refuses sockets without a valid token', async () => {
    const noToken = t.connect(undefined);
    expect((await waitFor(noToken, 'connect_error')).message).toBe('Unauthorized');
    const badToken = t.connect('forged.token.value');
    expect((await waitFor(badToken, 'connect_error')).message).toBe('Unauthorized');
  });
});

describe('presence', () => {
  it('announces online and offline, and saves lastSeen', async () => {
    const alice = await createUser(t.api);
    const bob = await createUser(t.api);
    const bobSocket = await online(bob);

    const cameOnline = waitFor(bobSocket, 'user-online');
    const aliceSocket = t.connect(alice.token);
    const initial = await waitFor(aliceSocket, 'online-users');
    expect(initial).toEqual(expect.arrayContaining([alice.id, bob.id]));
    expect((await cameOnline).userId).toBe(alice.id);

    const wentOffline = waitFor(bobSocket, 'user-offline');
    aliceSocket.disconnect();
    const data = await wentOffline;
    expect(data.userId).toBe(alice.id);

    await new Promise((resolve) => setTimeout(resolve, 100));
    const saved = await User.findById(alice.id);
    expect(saved.lastSeen).toBeInstanceOf(Date);
  });

  it('keeps a user online while another tab is still open', async () => {
    const alice = await createUser(t.api);
    const bob = await createUser(t.api);
    const bobSocket = await online(bob);
    const tab1 = await online(alice);
    await online(alice);

    const silence = expectNoEvent(bobSocket, 'user-offline');
    tab1.disconnect();
    await silence;
  });
});

describe('messages and typing', () => {
  let alice;
  let bob;
  let chatId;

  beforeEach(async () => {
    alice = await createUser(t.api);
    bob = await createUser(t.api);
    await t.api().post('/api/contact/add').set(alice.auth).send({ email: bob.email }).expect(201);
    chatId = (await t.api().get(`/api/chat/${bob.id}`).set(alice.auth)).body.chatId;
  });

  it('pushes a sent message to both people, and to nobody else', async () => {
    const aliceSocket = await online(alice);
    const bobSocket = await online(bob);
    const carol = await createUser(t.api);
    const carolSocket = await online(carol);

    const toBob = waitFor(bobSocket, 'receive-message');
    const toAlice = waitFor(aliceSocket, 'receive-message');
    const notCarol = expectNoEvent(carolSocket, 'receive-message');

    await t.api().post('/api/message/send').set(alice.auth).send({ chatId, text: 'hello' }).expect(201);

    expect((await toBob).text).toBe('hello');
    expect((await toAlice).chatId).toBe(chatId);
    await notCarol;
  });

  it('relays typing and stop-typing to the other person', async () => {
    const aliceSocket = await online(alice);
    const bobSocket = await online(bob);

    const typing = waitFor(bobSocket, 'typing');
    aliceSocket.emit('typing', { to: bob.id, chatId });
    expect(await typing).toEqual({ from: alice.id, chatId });

    const stopped = waitFor(bobSocket, 'stop-typing');
    aliceSocket.emit('stop-typing', { to: bob.id, chatId });
    expect(await stopped).toEqual({ from: alice.id, chatId });
  });

  it('tells a user when someone adds them as a contact', async () => {
    const carol = await createUser(t.api);
    const carolSocket = await online(carol);
    const updated = waitFor(carolSocket, 'contacts-updated');
    await t.api().post('/api/contact/add').set(alice.auth).send({ email: carol.email }).expect(201);
    await updated;
  });
});
