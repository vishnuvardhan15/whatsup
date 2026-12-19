const Chat = require('../model/chat');
const Message = require('../model/message');
const { startTestServer, createUser } = require('./helpers');

let t;
let alice;
let bob;
let chatId;

beforeAll(async () => {
  t = await startTestServer(__filename);
});
beforeEach(async () => {
  alice = await createUser(t.api);
  bob = await createUser(t.api);
  await t.api().post('/api/contact/add').set(alice.auth).send({ email: bob.email }).expect(201);
  chatId = (await t.api().get(`/api/chat/${bob.id}`).set(alice.auth).expect(200)).body.chatId;
});
afterEach(() => t.reset());
afterAll(() => t.stop());

const send = (user, text, id = chatId) => t.api().post('/api/message/send').set(user.auth).send({ chatId: id, text });
const history = (user, contactId) => t.api().get(`/api/chat/${contactId}`).set(user.auth).expect(200);

describe('GET /api/chat/:contactId', () => {
  it('returns the same chat from both sides', async () => {
    const fromBob = await history(bob, alice.id);
    expect(fromBob.body.chatId).toBe(chatId);
    expect(await Chat.countDocuments()).toBe(1);
  });

  it('creates the chat if it does not exist yet', async () => {
    const carol = await createUser(t.api);
    const res = await history(alice, carol.id);
    expect(res.body.messages).toEqual([]);
    expect(await Chat.countDocuments()).toBe(2);
  });

  it('rejects a malformed id with 400', async () => {
    await t.api().get('/api/chat/not-an-id').set(alice.auth).expect(400);
  });
});

describe('POST /api/message/send', () => {
  it('saves the message, links it to the chat and returns it', async () => {
    const res = await send(alice, '  hello bob  ').expect(201);
    expect(res.body.message).toMatchObject({ text: 'hello bob', senderId: alice.id, chatId });

    const chat = await Chat.findById(chatId);
    expect(chat.messages.map(String)).toEqual([res.body.message._id]);
    expect(await Message.countDocuments({ chatId })).toBe(1);
  });

  it('returns messages oldest to newest', async () => {
    await send(alice, 'one').expect(201);
    await send(bob, 'two').expect(201);
    await send(alice, 'three').expect(201);
    const res = await history(bob, alice.id);
    expect(res.body.messages.map((m) => m.text)).toEqual(['one', 'two', 'three']);
  });

  it('validates the text and the chat id', async () => {
    await send(alice, '   ').expect(400);
    await send(alice, undefined).expect(400);
    await send(alice, 'x'.repeat(2001)).expect(400);
    await send(alice, 'x'.repeat(2000)).expect(201);
    await send(alice, 'hi', 'not-an-id').expect(400);
    await send(alice, 'hi', '64b7f0f0f0f0f0f0f0f0f0f0').expect(404);
    expect(await Message.countDocuments()).toBe(1);
  });

  it('does not let someone outside the chat post in it', async () => {
    const mallory = await createUser(t.api);
    const res = await send(mallory, 'let me in').expect(403);
    expect(res.body.message).toBe('You are not part of this chat');
    expect(await Message.countDocuments()).toBe(0);
  });
});

describe('DELETE /api/chat/:chatId/messages (clear chat)', () => {
  it('clears the chat for me only; new messages still appear', async () => {
    await send(alice, 'old 1').expect(201);
    await send(bob, 'old 2').expect(201);

    await t.api().delete(`/api/chat/${chatId}/messages`).set(alice.auth).expect(200);

    expect((await history(alice, bob.id)).body.messages).toEqual([]);
    expect((await history(bob, alice.id)).body.messages).toHaveLength(2); // Bob keeps his copy
    expect(await Message.countDocuments()).toBe(2); // nothing deleted from the database

    const contacts = await t.api().get('/api/contacts').set(alice.auth).expect(200);
    expect(contacts.body[0].lastMessage).toBeNull(); // preview hidden for Alice too

    await send(bob, 'after clear').expect(201);
    expect((await history(alice, bob.id)).body.messages.map((m) => m.text)).toEqual(['after clear']);
  });

  it('only participants can clear, and the old delete-everything route is gone', async () => {
    const mallory = await createUser(t.api);
    await t.api().delete(`/api/chat/${chatId}/messages`).set(mallory.auth).expect(403);
    await t.api().delete('/api/chat/not-an-id/messages').set(alice.auth).expect(400);
    await t.api().delete('/api/messages').set(alice.auth).expect(404);
  });
});
