import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { app } from '../src/app.js';
import { clearTestDb, closeTestDb, connectTestDb } from './db-helper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE_CSV_PATH = path.resolve(__dirname, '../../docs/sample-costs.csv');

beforeAll(async () => {
  await connectTestDb();
});

afterEach(async () => {
  await clearTestDb();
});

afterAll(async () => {
  await closeTestDb();
});

async function setupWorkspace(email = 'admin@acme.in', workspaceName = 'Acme Cloud') {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Admin User',
    email,
    password: 'Password1',
    workspaceName,
  });

  const proj1 = await agent.post('/api/v1/projects').send({ name: 'Core API' });
  const proj2 = await agent.post('/api/v1/projects').send({ name: 'Analytics' });

  return {
    agent,
    coreApiId: proj1.body.data.project.id,
    analyticsId: proj2.body.data.project.id,
  };
}

describe('Costs endpoints & CSV import', () => {
  it('A3-03 rejects an unterminated quoted notes field during CSV dry run', async () => {
    const { agent } = await setupWorkspace();
    const csv = [
      'date,provider,service,project,environment,amount,notes',
      '2024-01-01,AWS,EC2,Core API,prod,10,"abc"',
    ].join('\n');
    const upload = (text, dryRun) =>
      agent
        .post(`/api/v1/costs/import?dryRun=${dryRun}`)
        .attach('file', Buffer.from(text), { filename: 'test.csv', contentType: 'text/csv' });

    const control = await upload(csv, true).expect(200);
    expect(control.body.data).toMatchObject({ valid: 1, invalid: 0, imported: 0 });
    for (const dryRun of [true, false]) {
      const malformed = await upload(csv.slice(0, -1), dryRun).expect(400);
      expect(malformed.body.error.code).toBe('INVALID_CSV_QUOTES');
    }
    const costs = await agent.get('/api/v1/costs').expect(200);
    expect(costs.body.meta.total).toBe(0);
  });

  it('supports CRUD, prevents deleting project with costs (409), and isolates workspaces (404)', async () => {
    const { agent: agentA, coreApiId } = await setupWorkspace('adminA@acme.in', 'Workspace A');
    const { agent: agentB, coreApiId: projectBId } = await setupWorkspace(
      'adminB@beta.in',
      'Workspace B'
    );

    const createRes = await agentA.post('/api/v1/costs').send({
      project: coreApiId,
      provider: 'aws',
      service: 'EC2',
      environment: 'PROD',
      date: '2026-12-01',
      amount: 1847.85,
      notes: 'Primary app server',
    });

    expect(createRes.status).toBe(201);
    const costId = createRes.body.data.cost.id;
    expect(createRes.body.data.cost).toMatchObject({
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: '2026-12-01',
      amount: 1847.85,
      source: 'manual',
    });

    // Deleting project with existing cost entry returns 409
    const delProjRes = await agentA.delete(`/api/v1/projects/${coreApiId}`);
    expect(delProjRes.status).toBe(409);
    expect(delProjRes.body.error.code).toBe('PROJECT_HAS_COSTS');

    // Workspace B cannot read, update, or delete Workspace A cost entry
    expect((await agentB.get(`/api/v1/costs/${costId}`)).status).toBe(404);
    expect((await agentB.put(`/api/v1/costs/${costId}`).send({ amount: 100 })).status).toBe(404);
    expect((await agentB.delete(`/api/v1/costs/${costId}`)).status).toBe(404);

    // Workspace A cannot create a cost entry referencing Workspace B project
    const crossProjRes = await agentA.post('/api/v1/costs').send({
      project: projectBId,
      provider: 'AWS',
      service: 'S3',
      environment: 'prod',
      date: '2026-12-01',
      amount: 50,
    });
    expect(crossProjRes.status).toBe(404);

    // Update and delete in Workspace A
    const updateRes = await agentA.put(`/api/v1/costs/${costId}`).send({ amount: 900.25 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.cost.amount).toBe(900.25);

    const deleteRes = await agentA.delete(`/api/v1/costs/${costId}`);
    expect(deleteRes.status).toBe(200);
    expect((await agentA.get(`/api/v1/costs/${costId}`)).status).toBe(404);
  });

  it('filters, sorts, paginates, and computes meta.totalAmount across full filtered set', async () => {
    const { agent, coreApiId, analyticsId } = await setupWorkspace();

    const entries = [
      {
        project: coreApiId,
        provider: 'AWS',
        service: 'EC2',
        environment: 'prod',
        date: '2026-12-01',
        amount: 100.5,
        notes: 'web cluster',
      },
      {
        project: coreApiId,
        provider: 'AWS',
        service: 'RDS',
        environment: 'prod',
        date: '2026-12-02',
        amount: 250.25,
        notes: 'primary database',
      },
      {
        project: coreApiId,
        provider: 'AWS',
        service: 'S3',
        environment: 'staging',
        date: '2026-12-03',
        amount: 49.25,
        notes: 'backup bucket',
      },
      {
        project: analyticsId,
        provider: 'GCP',
        service: 'BigQuery',
        environment: 'prod',
        date: '2026-12-04',
        amount: 500,
        notes: 'warehouse queries',
      },
    ];

    for (const entry of entries) {
      await agent.post('/api/v1/costs').send(entry);
    }

    // Filter by provider=AWS & environment=prod, paginate limit=1, page=2
    const filteredRes = await agent.get(
      '/api/v1/costs?provider=AWS&environment=prod&sort=amount&page=2&limit=1'
    );

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toHaveLength(1);
    expect(filteredRes.body.data[0].service).toBe('RDS');
    expect(filteredRes.body.meta).toMatchObject({
      total: 2,
      page: 2,
      limit: 1,
      totalAmount: 350.75,
    });

    // Date range + text search q
    const searchRes = await agent.get('/api/v1/costs?from=2026-12-02&to=2026-12-04&q=database');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].service).toBe('RDS');
    expect(searchRes.body.meta.totalAmount).toBe(250.25);

    // Empty query parameters should be ignored rather than returning 422
    const emptyFilterRes = await agent.get('/api/v1/costs?provider=&from=&to=&project=&q=');
    expect(emptyFilterRes.status).toBe(200);
    expect(emptyFilterRes.body.meta.total).toBe(4);
  });

  it('returns 422 for invalid amounts, future dates past tomorrow, and invalid enums', async () => {
    const { agent, coreApiId } = await setupWorkspace();

    const farFuture = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const badAmount = await agent.post('/api/v1/costs').send({
      project: coreApiId,
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: '2026-12-01',
      amount: 12.345,
    });
    expect(badAmount.status).toBe(422);

    const negAmount = await agent.post('/api/v1/costs').send({
      project: coreApiId,
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: '2026-12-01',
      amount: -5,
    });
    expect(negAmount.status).toBe(422);

    const futureDate = await agent.post('/api/v1/costs').send({
      project: coreApiId,
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: farFuture,
      amount: 10,
    });
    expect(futureDate.status).toBe(422);

    const badProvider = await agent.post('/api/v1/costs').send({
      project: coreApiId,
      provider: 'Oracle',
      service: 'Compute',
      environment: 'prod',
      date: '2026-12-01',
      amount: 10,
    });
    expect(badProvider.status).toBe(422);
  });

  it('returns CSV import template and imports docs/sample-costs.csv successfully', async () => {
    const { agent } = await setupWorkspace();

    const templateRes = await agent.get('/api/v1/costs/import/template');
    expect(templateRes.status).toBe(200);
    expect(templateRes.headers['content-type']).toContain('text/csv');
    expect(templateRes.text).toContain('date,provider,service,project,environment,amount,notes');

    const sampleCsv = fs.readFileSync(SAMPLE_CSV_PATH);
    const importRes = await agent
      .post('/api/v1/costs/import')
      .attach('file', sampleCsv, { filename: 'sample-costs.csv', contentType: 'text/csv' });

    expect(importRes.status).toBe(200);
    expect(importRes.body.data).toEqual({
      totalRows: 4,
      valid: 4,
      invalid: 0,
      imported: 4,
      errors: [],
    });

    const listRes = await agent.get('/api/v1/costs');
    expect(listRes.body.meta.total).toBe(4);
    expect(listRes.body.meta.totalAmount).toBe(2095.75);
  });

  it('supports dryRun without writing and reports exact row numbers for invalid rows while importing valid ones', async () => {
    const { agent } = await setupWorkspace();

    const csvContent = [
      'date,provider,service,project,environment,amount,notes',
      '2026-12-01,aws,EC2,Core API,PROD,100.00,valid row 2',
      '',
      '2026-12-02,AWS,S3,Core API,prod,12.345,bad decimals on row 4',
      '2026-12-03,GCP,BigQuery,MissingProj,dev,50.00,missing project on row 5',
      '2026-12-04,AWS,EC2,Core API,prod,10.00,note,extra_col_on_row_6',
      '2026-12-05,Azure,VM,Analytics,staging,200.50,valid row 7',
    ].join('\n');

    const dryRunRes = await agent
      .post('/api/v1/costs/import?dryRun=true')
      .attach('file', Buffer.from(csvContent), { filename: 'test.csv', contentType: 'text/csv' });

    expect(dryRunRes.status).toBe(200);
    expect(dryRunRes.body.data).toMatchObject({
      totalRows: 5,
      valid: 2,
      invalid: 3,
      imported: 0,
    });
    expect(dryRunRes.body.data.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 4, field: 'amount' }),
        expect.objectContaining({ row: 5, field: 'project' }),
        expect.objectContaining({ row: 6, field: 'row' }),
      ])
    );

    // Dry run wrote nothing
    expect((await agent.get('/api/v1/costs')).body.meta.total).toBe(0);

    // Real import inserts valid rows (2) and skips invalid rows (3)
    const realRes = await agent
      .post('/api/v1/costs/import')
      .attach('file', Buffer.from(csvContent), { filename: 'test.csv', contentType: 'text/csv' });

    expect(realRes.status).toBe(200);
    expect(realRes.body.data).toMatchObject({
      totalRows: 5,
      valid: 2,
      invalid: 3,
      imported: 2,
    });
    expect((await agent.get('/api/v1/costs')).body.meta.totalAmount).toBe(300.5);
  });

  it('enforces admin-only createMissingProjects and validates headers, size limit, and file type', async () => {
    const { agent: adminAgent } = await setupWorkspace();

    await adminAgent.post('/api/v1/users').send({
      name: 'Member',
      email: 'member@acme.in',
      password: 'Password1',
    });
    const memberAgent = request.agent(app);
    await memberAgent.post('/api/v1/auth/login').send({
      email: 'member@acme.in',
      password: 'Password1',
    });

    const newProjCsv = [
      'date,provider,service,project,environment,amount,notes',
      '2026-12-01,AWS,Lambda,NewService,prod,75.00,auto project',
    ].join('\n');

    const memberCreateProj = await memberAgent
      .post('/api/v1/costs/import?createMissingProjects=true')
      .attach('file', Buffer.from(newProjCsv), { filename: 'new.csv', contentType: 'text/csv' });
    expect(memberCreateProj.status).toBe(403);

    const adminCreateProj = await adminAgent
      .post('/api/v1/costs/import?createMissingProjects=true')
      .attach('file', Buffer.from(newProjCsv), { filename: 'new.csv', contentType: 'text/csv' });
    expect(adminCreateProj.status).toBe(200);
    expect(adminCreateProj.body.data.imported).toBe(1);

    // Bad headers -> 400 listing missing headers
    const badHeadersCsv = 'date,provider,service\n2026-12-01,AWS,EC2';
    const badHeaderRes = await adminAgent
      .post('/api/v1/costs/import')
      .attach('file', Buffer.from(badHeadersCsv), {
        filename: 'bad-headers.csv',
        contentType: 'text/csv',
      });
    expect(badHeaderRes.status).toBe(400);
    expect(badHeaderRes.body.error.code).toBe('INVALID_CSV_HEADERS');
    expect(badHeaderRes.body.error.message).toContain('project');
    expect(badHeaderRes.body.error.message).toContain('environment');
    expect(badHeaderRes.body.error.message).toContain('amount');

    // Non-CSV file -> 400
    const nonCsvRes = await adminAgent
      .post('/api/v1/costs/import')
      .attach('file', Buffer.from('{"hello":"world"}'), {
        filename: 'data.json',
        contentType: 'application/json',
      });
    expect(nonCsvRes.status).toBe(400);
    expect(nonCsvRes.body.error.code).toBe('INVALID_FILE_TYPE');

    // File > 2 MB -> 400 FILE_TOO_LARGE
    const hugeBuffer = Buffer.alloc(2 * 1024 * 1024 + 10, 'a');
    const tooLargeRes = await adminAgent
      .post('/api/v1/costs/import')
      .attach('file', hugeBuffer, { filename: 'huge.csv', contentType: 'text/csv' });
    expect(tooLargeRes.status).toBe(400);
    expect(tooLargeRes.body.error.code).toBe('FILE_TOO_LARGE');
  });
});
