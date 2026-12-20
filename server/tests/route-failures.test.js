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

async function registerAdminAgent() {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Admin User',
    email: 'admin@route-failures.in',
    password: 'Password1',
    workspaceName: 'Failure Audit Workspace',
  });
  return agent;
}

function expectStandardError(res, expectedStatus, expectedCode) {
  expect(res.status).toBe(expectedStatus);
  expect(res.body).toHaveProperty('error');
  expect(res.body.error.code).toBe(expectedCode);
  expect(typeof res.body.error.message).toBe('string');
  expect(res.body.error.message.length).toBeGreaterThan(0);
}

describe('Route failure coverage & standard error shape', () => {
  it('enforces authentication and standard 401 error shape across protected routes', async () => {
    const unauthEndpoints = [
      '/api/v1/projects',
      '/api/v1/costs/import/template',
      '/api/v1/budgets',
      '/api/v1/analytics/summary',
      '/api/v1/analytics/trend',
      '/api/v1/analytics/breakdown',
      '/api/v1/analytics/top-drivers',
      '/api/v1/savings/summary',
      '/api/v1/reports/monthly.csv',
    ];

    for (const path of unauthEndpoints) {
      const res = await request(app).get(path);
      expectStandardError(res, 401, 'UNAUTHORIZED');
    }
  });

  it('returns 422 VALIDATION_ERROR on invalid analytics, budgets, savings, projects, and reports params', async () => {
    const agent = await registerAdminAgent();

    expectStandardError(
      await agent.get('/api/v1/projects/not-an-object-id'),
      422,
      'VALIDATION_ERROR'
    );
    expectStandardError(await agent.get('/api/v1/budgets?month=2026-13'), 422, 'VALIDATION_ERROR');

    expectStandardError(
      await agent.get('/api/v1/analytics/summary?month=invalid'),
      422,
      'VALIDATION_ERROR'
    );
    expectStandardError(
      await agent.get('/api/v1/analytics/trend?months=99'),
      422,
      'VALIDATION_ERROR'
    );
    expectStandardError(
      await agent.get('/api/v1/analytics/breakdown?by=invalid'),
      422,
      'VALIDATION_ERROR'
    );
    expectStandardError(
      await agent.get('/api/v1/analytics/breakdown?from=2026-02-30'),
      422,
      'VALIDATION_ERROR'
    );
    expectStandardError(
      await agent.get('/api/v1/analytics/top-drivers?limit=500'),
      422,
      'VALIDATION_ERROR'
    );

    expectStandardError(
      await agent.get('/api/v1/savings?status=invalid-status'),
      422,
      'VALIDATION_ERROR'
    );
    expectStandardError(
      await agent.post('/api/v1/savings').send({
        title: 'Negative savings test',
        estimatedMonthlySaving: -10,
      }),
      422,
      'VALIDATION_ERROR'
    );
    expectStandardError(
      await agent.post('/api/v1/savings').send({
        title: 'Too many decimals',
        estimatedMonthlySaving: 12.345,
      }),
      422,
      'VALIDATION_ERROR'
    );

    const badReportRes = await agent.get('/api/v1/reports/monthly.csv?month=invalid');
    expectStandardError(badReportRes, 422, 'VALIDATION_ERROR');
    expect(badReportRes.headers['content-disposition']).toBeUndefined();
  });

  it('returns 400 INVALID_JSON on malformed JSON body and 404 on unknown project ID', async () => {
    const agent = await registerAdminAgent();

    const malformedRes = await agent
      .post('/api/v1/projects')
      .set('Content-Type', 'application/json')
      .send('{"name": "broken"');
    expectStandardError(malformedRes, 400, 'INVALID_JSON');

    const missingProjectRes = await agent.get('/api/v1/projects/6610a1b2c3d4e5f600000099');
    expectStandardError(missingProjectRes, 404, 'NOT_FOUND');
  });
});
