import request from 'supertest';
import { app } from '../src/app.js';
import { clearTestDb, closeTestDb, connectTestDb } from './db-helper.js';

beforeAll(async () => {
  await connectTestDb();
});

afterEach(async () => {
  await clearTestDb();
});

afterAll(async () => {
  await closeTestDb();
});

const validUser = {
  name: 'Asha Rao',
  email: 'asha@acme.in',
  password: 'Password1',
  workspaceName: 'Acme Cloud',
};

describe('Auth endpoints', () => {
  it('POST /api/v1/auth/register creates workspace + admin and sets httpOnly cookie', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({
      name: 'Asha Rao',
      email: 'asha@acme.in',
      role: 'admin',
      workspace: {
        name: 'Acme Cloud',
        currency: 'INR',
      },
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies.some((c) => c.startsWith('token=') && c.includes('HttpOnly'))).toBe(true);
  });

  it('POST /api/v1/auth/register returns 409 for duplicate email', async () => {
    await request(app).post('/api/v1/auth/register').send(validUser);

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...validUser, workspaceName: 'Another Workspace' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('POST /api/v1/auth/register returns 422 for invalid body', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: '',
      email: 'not-an-email',
      password: 'short',
      workspaceName: '',
    });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
  });

  it('POST /api/v1/auth/login logs in and GET /api/v1/auth/me returns current user', async () => {
    await request(app).post('/api/v1/auth/register').send(validUser);

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: validUser.email,
      password: validUser.password,
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.email).toBe('asha@acme.in');

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user).toMatchObject({
      email: 'asha@acme.in',
      role: 'admin',
      workspace: { name: 'Acme Cloud', currency: 'INR' },
    });
  });

  it('POST /api/v1/auth/login returns 401 on wrong password', async () => {
    await request(app).post('/api/v1/auth/register').send(validUser);

    const res = await request(app).post('/api/v1/auth/login').send({
      email: validUser.email,
      password: 'WrongPassword1',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('GET /api/v1/auth/me returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/v1/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /api/v1/auth/logout clears cookie and ends session', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send(validUser);

    const logoutRes = await agent.post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data.message).toMatch(/logged out/i);

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(401);
  });

  it('enforces rate limit of 10 requests per minute on /auth/login', async () => {
    for (let i = 0; i < 10; i += 1) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('x-test-rate-limit', 'true')
        .send({ email: 'nobody@acme.in', password: 'Password1' });
      expect(res.status).toBe(401);
    }

    const blockedRes = await request(app)
      .post('/api/v1/auth/login')
      .set('x-test-rate-limit', 'true')
      .send({ email: 'nobody@acme.in', password: 'Password1' });

    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});
