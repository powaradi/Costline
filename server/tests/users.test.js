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

async function registerAdmin(overrides = {}) {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/register').send({
    name: 'Admin User',
    email: 'admin@acme.in',
    password: 'Password1',
    workspaceName: 'Acme Cloud',
    ...overrides,
  });
  return { agent, user: res.body.data.user };
}

describe('Users endpoints (admin only)', () => {
  it('admin can list users and create a member who can log in', async () => {
    const { agent: adminAgent } = await registerAdmin();

    const createRes = await adminAgent.post('/api/v1/users').send({
      name: 'Dev Member',
      email: 'member@acme.in',
    });

    expect(createRes.status).toBe(201);
    expect(createRes.headers['cache-control']).toBe('no-store');
    expect(createRes.body.data.user).toMatchObject({
      name: 'Dev Member',
      email: 'member@acme.in',
      role: 'member',
    });
    expect(typeof createRes.body.data.temporaryPassword).toBe('string');

    const listRes = await adminAgent.get('/api/v1/users');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(2);
    expect(listRes.body.meta).toMatchObject({ page: 1, limit: 20, total: 2 });
    for (const userRecord of listRes.body.data) {
      expect(userRecord).not.toHaveProperty('password');
      expect(userRecord).not.toHaveProperty('passwordHash');
      expect(userRecord).not.toHaveProperty('temporaryPassword');
    }

    const memberAgent = request.agent(app);
    const loginRes = await memberAgent.post('/api/v1/auth/login').send({
      email: 'member@acme.in',
      password: createRes.body.data.temporaryPassword,
    });
    expect(loginRes.status).toBe(200);
  });

  it('member gets 403 on all admin user routes', async () => {
    const { agent: adminAgent, user: adminUser } = await registerAdmin();
    await adminAgent.post('/api/v1/users').send({
      name: 'Dev Member',
      email: 'member@acme.in',
      password: 'Password1',
    });

    const memberAgent = request.agent(app);
    await memberAgent.post('/api/v1/auth/login').send({
      email: 'member@acme.in',
      password: 'Password1',
    });

    const getRes = await memberAgent.get('/api/v1/users');
    expect(getRes.status).toBe(403);
    expect(getRes.body.error.code).toBe('FORBIDDEN');

    const postRes = await memberAgent.post('/api/v1/users').send({
      name: 'Another',
      email: 'another@acme.in',
    });
    expect(postRes.status).toBe(403);

    const delRes = await memberAgent.delete(`/api/v1/users/${adminUser.id}`);
    expect(delRes.status).toBe(403);
  });

  it('admin cannot delete themselves and can delete a member', async () => {
    const { agent: adminAgent, user: adminUser } = await registerAdmin();

    const selfDelRes = await adminAgent.delete(`/api/v1/users/${adminUser.id}`);
    expect(selfDelRes.status).toBe(400);
    expect(selfDelRes.body.error.code).toBe('CANNOT_DELETE_SELF');

    const createRes = await adminAgent.post('/api/v1/users').send({
      name: 'Dev Member',
      email: 'member@acme.in',
      password: 'Password1',
    });
    const memberId = createRes.body.data.user.id;

    const delRes = await adminAgent.delete(`/api/v1/users/${memberId}`);
    expect(delRes.status).toBe(200);

    const listRes = await adminAgent.get('/api/v1/users');
    expect(listRes.body.data).toHaveLength(1);
  });

  it('returns 409 for duplicate email and 422 for invalid body on POST /users', async () => {
    const { agent: adminAgent } = await registerAdmin();

    const invalidRes = await adminAgent.post('/api/v1/users').send({
      name: '',
      email: 'bad-email',
    });
    expect(invalidRes.status).toBe(422);

    const dupRes = await adminAgent.post('/api/v1/users').send({
      name: 'Duplicate',
      email: 'admin@acme.in',
    });
    expect(dupRes.status).toBe(409);
  });

  it('admin from workspace A gets 404 when deleting user in workspace B', async () => {
    const { agent: agentA } = await registerAdmin({
      email: 'adminA@acme.in',
      workspaceName: 'Workspace A',
    });
    const { user: adminB } = await registerAdmin({
      email: 'adminB@beta.in',
      workspaceName: 'Workspace B',
    });

    const res = await agentA.delete(`/api/v1/users/${adminB.id}`);
    expect(res.status).toBe(404);
  });
});
