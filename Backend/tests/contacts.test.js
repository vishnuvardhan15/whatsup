const User = require('../model/user');
const Chat = require('../model/chat');
const { startTestServer, createUser } = require('./helpers');

let t;
beforeAll(async () => {
  t = await startTestServer(__filename);
});
afterEach(() => t.reset());
afterAll(() => t.stop());

const addContact = (user, email) => t.api().post('/api/contact/add').set(user.auth).send({ email });

describe('POST /api/contact/add', () => {
  it('adds the contact to BOTH users and creates one chat', async () => {
    const alice = await createUser(t.api);
    const bob = await createUser(t.api, { email: 'bob@example.com' });

    const res = await addContact(alice, 'BOB@Example.com').expect(201); // case-insensitive
    expect(res.body.message).toBe('Contact added successfully');

    const [a, b] = await Promise.all([User.findById(alice.id), User.findById(bob.id)]);
    expect(a.contacts.map(String)).toEqual([bob.id]);
    expect(b.contacts.map(String)).toEqual([alice.id]);
    expect(await Chat.countDocuments()).toBe(1);
  });

  it('rejects yourself, duplicates, unknown emails and an empty email', async () => {
    const alice = await createUser(t.api, { email: 'alice@example.com' });
    const bob = await createUser(t.api, { email: 'bob@example.com' });
    await addContact(alice, 'bob@example.com').expect(201);

    expect((await addContact(alice, 'alice@example.com').expect(400)).body.message).toBe('You cannot add yourself');
    expect((await addContact(alice, 'bob@example.com').expect(400)).body.message).toBe('Contact already exists');
    expect((await addContact(bob, 'alice@example.com').expect(400)).body.message).toBe('Contact already exists');
    expect((await addContact(alice, 'ghost@example.com').expect(404)).body.message).toBe('User not found');
    await addContact(alice, '   ').expect(400);
    expect(await Chat.countDocuments()).toBe(1); // nothing extra was created
  });

  it('treats regex characters in the email literally', async () => {
    const alice = await createUser(t.api);
    await createUser(t.api, { email: 'bob@example.com' });
    await addContact(alice, '.*@example.com').expect(404);
  });
});

describe('GET /api/contacts', () => {
  it('returns public fields only, with the last message, newest conversation first', async () => {
    const alice = await createUser(t.api);
    const bob = await createUser(t.api, { name: 'Bob', email: 'bob@example.com' });
    const carol = await createUser(t.api, { name: 'Carol', email: 'carol@example.com' });
    await addContact(alice, bob.email).expect(201);
    await addContact(alice, carol.email).expect(201);

    const empty = await t.api().get('/api/contacts').set(alice.auth).expect(200);
    expect(empty.body).toHaveLength(2);
    empty.body.forEach((c) => {
      expect(c.password).toBeUndefined();
      expect(c.lastMessage).toBeNull();
    });

    // talk to Bob first, then Carol: Carol must come first
    const chatBob = (await t.api().get(`/api/chat/${bob.id}`).set(alice.auth)).body;
    await t.api().post('/api/message/send').set(alice.auth).send({ chatId: chatBob.chatId, text: 'hi bob' }).expect(201);
    const chatCarol = (await t.api().get(`/api/chat/${carol.id}`).set(alice.auth)).body;
    await t.api().post('/api/message/send').set(carol.auth).send({ chatId: chatCarol.chatId, text: 'hey alice!' }).expect(201);

    const res = await t.api().get('/api/contacts').set(alice.auth).expect(200);
    expect(res.body.map((c) => c.name)).toEqual(['Carol', 'Bob']);
    expect(res.body[0].lastMessage).toMatchObject({ text: 'hey alice!', senderId: carol.id });
    expect(res.body[1].lastMessage.text).toBe('hi bob');
  });
});
