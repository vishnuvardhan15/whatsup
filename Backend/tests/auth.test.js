const User = require('../model/user');
const { startTestServer, createUser } = require('./helpers');

let t;
beforeAll(async () => {
  t = await startTestServer(__filename);
});
afterEach(() => t.reset());
afterAll(() => t.stop());

describe('POST /api/auth/signup', () => {
  it('creates a user and stores a bcrypt hash, not the password', async () => {
    const res = await t
      .api()
      .post('/api/auth/signup')
      .send({ name: '  Vishnu Vardhan ', email: ' vishnu@example.com ', password: 'secret123' })
      .expect(201);
    expect(res.body.message).toBe('User Registered Successfully');

    const saved = await User.findOne({ email: 'vishnu@example.com' });
    expect(saved.name).toBe('Vishnu Vardhan'); // trimmed
    expect(saved.password).not.toBe('secret123');
    expect(saved.password).toMatch(/^\$2[aby]\$10\$/); // bcrypt, cost 10
  });

  it.each([
    [{ email: 'a@b.com', password: 'secret123' }, 'Name, email and password are required'],
    [{ name: 'A', password: 'secret123' }, 'Name, email and password are required'],
    [{ name: '   ', email: 'a@b.com', password: 'secret123' }, 'Name, email and password are required'],
    [{ name: 'A', email: 'a@b.com', password: '123' }, 'Password must be at least 6 characters'],
  ])('rejects invalid input with 400 (%#)', async (body, message) => {
    const res = await t.api().post('/api/auth/signup').send(body).expect(400);
    expect(res.body.message).toBe(message);
    expect(await User.countDocuments()).toBe(0);
  });

  it('rejects a duplicate email', async () => {
    await createUser(t.api, { email: 'taken@example.com' });
    const res = await t
      .api()
      .post('/api/auth/signup')
      .send({ name: 'Other', email: 'taken@example.com', password: 'secret123' })
      .expect(400);
    expect(res.body.message).toBe('Email already exists');
    expect(await User.countDocuments({ email: 'taken@example.com' })).toBe(1);
  });

  it('returns a JSON 400 for a body that is not valid JSON', async () => {
    const res = await t
      .api()
      .post('/api/auth/signup')
      .set('Content-Type', 'application/json')
      .send('{"name": ')
      .expect(400);
    expect(res.body.message).toBe('Request body is not valid JSON');
  });
});

describe('POST /api/auth/login', () => {
  it('returns a token and the user details the frontend stores', async () => {
    await t.api().post('/api/auth/signup').send({ name: 'Vishnu Vardhan', email: 'v@example.com', password: 'secret123' });

    const res = await t.api().post('/api/auth/login').send({ email: ' v@example.com ', password: 'secret123' }).expect(200);
    expect(res.body).toMatchObject({
      message: 'Login Successful',
      user_name: 'Vishnu', // first name, shown in the top bar
      full_name: 'Vishnu Vardhan',
      email: 'v@example.com',
    });
    expect(res.body.token.split('.')).toHaveLength(3); // header.payload.signature
    expect(res.body.password).toBeUndefined();
  });

  it('gives 404 for an unknown email, 400 for a wrong password or missing fields', async () => {
    await createUser(t.api, { email: 'known@example.com' });
    await t.api().post('/api/auth/login').send({ email: 'nobody@example.com', password: 'secret123' }).expect(404);
    await t.api().post('/api/auth/login').send({ email: 'known@example.com', password: 'wrong-one' }).expect(400);
    await t.api().post('/api/auth/login').send({ email: 'known@example.com' }).expect(400);
  });
});

describe('protected routes and user list', () => {
  it('reject requests without a valid token', async () => {
    await t.api().get('/api/contacts').expect(401);
    await t.api().get('/api/contacts').set('Authorization', 'Bearer not-a-real-token').expect(401);
    await t.api().get('/api/contacts').set('Authorization', 'Token abc').expect(401);
  });

  it('answers unknown routes with a JSON 404', async () => {
    const res = await t.api().get('/api/nothing-here').expect(404);
    expect(res.body.message).toMatch(/not found/);
  });
});
