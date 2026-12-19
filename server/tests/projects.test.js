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

async function registerWorkspaceAdmin(email, workspaceName) {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Admin User',
    email,
    password: 'Password1',
    workspaceName,
  });
  return agent;
}

describe('Projects endpoints', () => {
  it('admin can CRUD projects and member can read but gets 403 on write routes', async () => {
    const adminAgent = await registerWorkspaceAdmin('admin@acme.in', 'Acme Cloud');

    const createRes = await adminAgent.post('/api/v1/projects').send({
      name: 'Core API',
      description: 'Primary production backend',
    });
    expect(createRes.status).toBe(201);
    const projectId = createRes.body.data.project.id;
    expect(createRes.body.data.project.name).toBe('Core API');

    // Duplicate name in same workspace returns 409
    const dupRes = await adminAgent.post('/api/v1/projects').send({
      name: 'Core API',
    });
    expect(dupRes.status).toBe(409);

    // Create member and log in
    await adminAgent.post('/api/v1/users').send({
      name: 'Viewer',
      email: 'member@acme.in',
      password: 'Password1',
    });
    const memberAgent = request.agent(app);
    await memberAgent.post('/api/v1/auth/login').send({
      email: 'member@acme.in',
      password: 'Password1',
    });

    // Member can list and view
    const listRes = await memberAgent.get('/api/v1/projects');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const getRes = await memberAgent.get(`/api/v1/projects/${projectId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.project.name).toBe('Core API');

    // Member gets 403 on create, update, delete
    const memberPost = await memberAgent.post('/api/v1/projects').send({ name: 'Blocked' });
    expect(memberPost.status).toBe(403);

    const memberPut = await memberAgent
      .put(`/api/v1/projects/${projectId}`)
      .send({ name: 'Updated' });
    expect(memberPut.status).toBe(403);

    const memberDelete = await memberAgent.delete(`/api/v1/projects/${projectId}`);
    expect(memberDelete.status).toBe(403);

    // Admin can update and delete
    const updateRes = await adminAgent.put(`/api/v1/projects/${projectId}`).send({
      name: 'Core API v2',
      description: 'Updated description',
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.project.name).toBe('Core API v2');

    const deleteRes = await adminAgent.delete(`/api/v1/projects/${projectId}`);
    expect(deleteRes.status).toBe(200);

    const afterDeleteRes = await adminAgent.get(`/api/v1/projects/${projectId}`);
    expect(afterDeleteRes.status).toBe(404);
  });

  it('returns 422 for invalid project body', async () => {
    const adminAgent = await registerWorkspaceAdmin('admin@acme.in', 'Acme Cloud');

    const res = await adminAgent.post('/api/v1/projects').send({ name: '' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('user from workspace A gets 404 for workspace B project', async () => {
    const agentA = await registerWorkspaceAdmin('adminA@acme.in', 'Workspace A');
    const agentB = await registerWorkspaceAdmin('adminB@beta.in', 'Workspace B');

    const createB = await agentB.post('/api/v1/projects').send({
      name: 'Secret Project',
      description: 'Belongs to B',
    });
    const projectBId = createB.body.data.project.id;

    // Same project name in workspace A is allowed
    const createA = await agentA.post('/api/v1/projects').send({
      name: 'Secret Project',
    });
    expect(createA.status).toBe(201);

    const getRes = await agentA.get(`/api/v1/projects/${projectBId}`);
    expect(getRes.status).toBe(404);

    const putRes = await agentA.put(`/api/v1/projects/${projectBId}`).send({ name: 'Hijack' });
    expect(putRes.status).toBe(404);

    const delRes = await agentA.delete(`/api/v1/projects/${projectBId}`);
    expect(delRes.status).toBe(404);
  });
});
