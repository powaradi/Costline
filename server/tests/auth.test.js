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

  it('POST /api/v1/auth/change-password validates input, clears mustChangePassword, revokes all tokens, and omits hashes', async () => {
    // Unauthenticated request gets 401
    const unauthRes = await request(app).post('/api/v1/auth/change-password').send({
      currentPassword: 'Password1',
      newPassword: 'NewPassword2',
    });
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error.code).toBe('UNAUTHORIZED');

    // Register admin & create a member with auto-generated temporary password (mustChangePassword = true)
    const adminAgent = request.agent(app);
    await adminAgent.post('/api/v1/auth/register').send(validUser);

    const createMemberRes = await adminAgent.post('/api/v1/users').send({
      name: 'Dev Member',
      email: 'member@acme.in',
    });
    const tempPassword = createMemberRes.body.data.temporaryPassword;
    expect(createMemberRes.body.data.user.mustChangePassword).toBe(true);

    // Log in with two separate agents for the same member to verify tokenVersion revokes all sessions
    const memberAgent1 = request.agent(app);
    const login1 = await memberAgent1.post('/api/v1/auth/login').send({
      email: 'member@acme.in',
      password: tempPassword,
    });
    expect(login1.status).toBe(200);
    expect(login1.body.data.user.mustChangePassword).toBe(true);

    const memberAgent2 = request.agent(app);
    const login2 = await memberAgent2.post('/api/v1/auth/login').send({
      email: 'member@acme.in',
      password: tempPassword,
    });
    expect(login2.status).toBe(200);
    const oldSetCookie = login2.headers['set-cookie'][0].split(';')[0];

    // Wrong current password returns 400 INVALID_CURRENT_PASSWORD (NOT 401)
    const wrongCurrentRes = await memberAgent1.post('/api/v1/auth/change-password').send({
      currentPassword: 'WrongPassword9',
      newPassword: 'NewPassword2',
    });
    expect(wrongCurrentRes.status).toBe(400);
    expect(wrongCurrentRes.body.error.code).toBe('INVALID_CURRENT_PASSWORD');

    // Weak new password returns 422
    const weakRes = await memberAgent1.post('/api/v1/auth/change-password').send({
      currentPassword: tempPassword,
      newPassword: 'short',
    });
    expect(weakRes.status).toBe(422);
    expect(weakRes.body.error.code).toBe('VALIDATION_ERROR');

    // Reusing current password returns 422
    const reuseRes = await memberAgent1.post('/api/v1/auth/change-password').send({
      currentPassword: tempPassword,
      newPassword: tempPassword,
    });
    expect(reuseRes.status).toBe(422);
    expect(reuseRes.body.error.code).toBe('VALIDATION_ERROR');

    // Valid change succeeds, clears cookie, sends no-store, never returns password/hash
    const successRes = await memberAgent1.post('/api/v1/auth/change-password').send({
      currentPassword: tempPassword,
      newPassword: 'NewPassword2',
    });
    expect(successRes.status).toBe(200);
    expect(successRes.headers['cache-control']).toBe('no-store');
    expect(successRes.body.data).toEqual({
      message: 'Password changed. Please log in again.',
    });
    const rawSuccessBody = JSON.stringify(successRes.body);
    expect(rawSuccessBody).not.toContain('passwordHash');
    expect(rawSuccessBody).not.toContain(tempPassword);
    expect(rawSuccessBody).not.toContain('NewPassword2');
    expect((successRes.headers['set-cookie'] || []).some((c) => c.startsWith('token=;'))).toBe(
      true
    );

    // Current session and other existing session tokens are both rejected via tokenVersion
    expect((await memberAgent1.get('/api/v1/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', oldSetCookie)).status).toBe(
      401
    );

    // Old password rejected, new password accepted and mustChangePassword is now false
    const oldLoginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'member@acme.in',
      password: tempPassword,
    });
    expect(oldLoginRes.status).toBe(401);

    const newLoginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'member@acme.in',
      password: 'NewPassword2',
    });
    expect(newLoginRes.status).toBe(200);
    expect(newLoginRes.body.data.user.mustChangePassword).toBe(false);
    expect(newLoginRes.body.data.user.passwordHash).toBeUndefined();
  });

  it('enforces rate limit of 10 requests per minute on /auth/change-password', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send(validUser);

    for (let i = 0; i < 10; i += 1) {
      const res = await agent
        .post('/api/v1/auth/change-password')
        .set('x-test-rate-limit', 'true')
        .send({ currentPassword: 'WrongPassword9', newPassword: 'NewPassword2' });
      expect(res.status).toBe(400);
    }

    const blockedRes = await agent
      .post('/api/v1/auth/change-password')
      .set('x-test-rate-limit', 'true')
      .send({ currentPassword: 'WrongPassword9', newPassword: 'NewPassword2' });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});
