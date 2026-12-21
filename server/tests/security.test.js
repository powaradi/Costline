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

describe('Security Controls', () => {
  it('A5-01 blocks workspace APIs until a temporary password is replaced and the member signs in again', async () => {
    const admin = request.agent(app);
    await admin.post('/api/v1/auth/register').send({
      name: 'Test Admin',
      workspaceName: 'Rotation',
      email: 'admin@example.test',
      password: 'AdminTest123',
    }).expect(201);
    const email = 'rotation@example.test';
    const invite = await admin.post('/api/v1/users').send({ name: 'Member', email }).expect(201);
    const currentPassword = invite.body.data.temporaryPassword;
    const member = request.agent(app);
    const login = (password) => member.post('/api/v1/auth/login').send({ email, password });
    await login(currentPassword).expect(200);
    const me = await member.get('/api/v1/auth/me').expect(200);
    expect(me.body.data.user.mustChangePassword).toBe(true);

    const expectBlocked = async (req) => {
      const res = await req.expect(403);
      expect(res.body.error).toMatchObject({
        code: 'PASSWORD_CHANGE_REQUIRED',
        message: expect.any(String),
      });
    };
    for (const path of [
      'workspace/settings', 'analytics/summary', 'projects', 'costs', 'budgets',
      'alerts', 'savings', 'reports/monthly.csv', 'users',
    ]) {
      await expectBlocked(member.get(`/api/v1/${path}`));
    }
    await expectBlocked(member.post('/api/v1/demo/seed'));
    await expectBlocked(member.post('/api/v1/costs').send({}));
    await member.post('/api/v1/auth/logout').expect(200);
    await member.get('/api/v1/auth/me').expect(401);
    await login(currentPassword).expect(200);

    const newPassword = 'ChangedTest456';
    await member.post('/api/v1/auth/change-password')
      .send({ currentPassword: 'WrongTest123', newPassword }).expect(400);
    await member.post('/api/v1/auth/change-password')
      .send({ currentPassword, newPassword: 'short' }).expect(422);
    const unchanged = await member.get('/api/v1/auth/me').expect(200);
    expect(unchanged.body.data.user.mustChangePassword).toBe(true);
    await expectBlocked(member.get('/api/v1/workspace/settings'));

    await member.post('/api/v1/auth/change-password').send({ currentPassword, newPassword }).expect(200);
    await member.get('/api/v1/workspace/settings').expect(401);
    await login(currentPassword).expect(401);
    const restored = await login(newPassword).expect(200);
    expect(restored.body.data.user.mustChangePassword).toBe(false);
    await member.get('/api/v1/workspace/settings').expect(200);
    await member.get('/api/v1/analytics/summary').expect(200);
    const denied = await member.get('/api/v1/users').expect(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');
  });

  it('revokes JWT tokenVersion server-side on logout even if raw cookie is replayed', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Asha Rao',
      email: 'asha@acme.in',
      password: 'Password1',
      workspaceName: 'Acme Cloud',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.mustChangePassword).toBe(false);

    const setCookieHeader = regRes.headers['set-cookie'][0];
    const tokenCookie = setCookieHeader.split(';')[0];

    // Confirm raw cookie works prior to logout
    const beforeLogout = await request(app).get('/api/v1/auth/me').set('Cookie', tokenCookie);
    expect(beforeLogout.status).toBe(200);

    // Logout using that cookie
    const logoutRes = await request(app).post('/api/v1/auth/logout').set('Cookie', tokenCookie);
    expect(logoutRes.status).toBe(200);

    // Replaying the exact same JWT cookie must now fail with 401
    const afterLogout = await request(app).get('/api/v1/auth/me').set('Cookie', tokenCookie);
    expect(afterLogout.status).toBe(401);
    expect(afterLogout.body.error.code).toBe('UNAUTHORIZED');
  });

  it('blocks cross-origin and cross-site state-changing requests while allowing CLIENT_URL origin', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send({
      name: 'Asha Rao',
      email: 'asha@acme.in',
      password: 'Password1',
      workspaceName: 'Acme Cloud',
    });

    const evilOriginRes = await agent
      .post('/api/v1/projects')
      .set('Origin', 'https://attacker.example')
      .send({ name: 'evil-proj' });
    expect(evilOriginRes.status).toBe(403);
    expect(evilOriginRes.body.error.code).toBe('CSRF_BLOCKED');

    const crossSiteRes = await agent
      .post('/api/v1/projects')
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ name: 'evil-proj-2' });
    expect(crossSiteRes.status).toBe(403);
    expect(crossSiteRes.body.error.code).toBe('CSRF_BLOCKED');

    const validOriginRes = await agent
      .post('/api/v1/projects')
      .set('Origin', 'http://localhost:5173')
      .send({ name: 'web-app' });
    expect(validOriginRes.status).toBe(201);
  });

  it('neutralizes CSV formula injection triggers in monthly CSV export', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send({
      name: 'Asha Rao',
      email: 'asha@acme.in',
      password: 'Password1',
      workspaceName: 'Acme Cloud',
    });

    const projRes = await agent.post('/api/v1/projects').send({ name: '=HYPERLINK("http://evil")' });
    const projectId = projRes.body.data.project.id;

    await agent.post('/api/v1/costs').send({
      project: projectId,
      provider: 'AWS',
      service: '+CMD|calc',
      environment: 'prod',
      date: '2026-12-05',
      amount: 100,
      notes: '@SUM(1+1)',
    });

    const csvRes = await agent.get('/api/v1/reports/monthly.csv?month=2026-12');
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("'=HYPERLINK");
    expect(csvRes.text).toContain("'+CMD|calc");
    expect(csvRes.text).toContain("'@SUM(1+1)");
  });

  it('rejects binary null-byte CSV payloads and non-CSV octet-stream uploads', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send({
      name: 'Asha Rao',
      email: 'asha@acme.in',
      password: 'Password1',
      workspaceName: 'Acme Cloud',
    });

    const octetRes = await agent
      .post('/api/v1/costs/import')
      .attach('file', Buffer.from('date,provider,service,project,environment,amount\n'), {
        filename: 'fake.csv',
        contentType: 'application/octet-stream',
      });
    expect(octetRes.status).toBe(400);
    expect(octetRes.body.error.code).toBe('INVALID_FILE_TYPE');

    const binaryRes = await agent
      .post('/api/v1/costs/import')
      .attach('file', Buffer.from('date,provider\0binary'), {
        filename: 'binary.csv',
        contentType: 'text/csv',
      });
    expect(binaryRes.status).toBe(400);
    expect(binaryRes.body.error.code).toBe('INVALID_FILE_TYPE');
  });

  it('marks auto-generated member passwords with mustChangePassword=true and enforces heavy rate limits', async () => {
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/register').send({
      name: 'Asha Rao',
      email: 'asha@acme.in',
      password: 'Password1',
      workspaceName: 'Acme Cloud',
    });

    const memberRes = await agent.post('/api/v1/users').send({
      name: 'Rohan Mehta',
      email: 'rohan@acme.in',
    });
    expect(memberRes.status).toBe(201);
    expect(memberRes.body.data.user.mustChangePassword).toBe(true);

    // Trigger heavy rate limiter (> 30/min) on monthly report endpoint
    for (let i = 0; i < 30; i += 1) {
      const okRes = await agent
        .get('/api/v1/reports/monthly.csv?month=2026-12')
        .set('x-test-rate-limit', 'true');
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await agent
      .get('/api/v1/reports/monthly.csv?month=2026-12')
      .set('x-test-rate-limit', 'true');
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});
