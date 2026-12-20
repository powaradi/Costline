import request from 'supertest';
import { app } from '../src/app.js';
import { Alert } from '../src/models/alert.js';
import { Workspace } from '../src/models/workspace.js';
import * as alertsService from '../src/services/alerts-service.js';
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

async function setupWorkspace(email = 'admin@acme.in', workspaceName = 'Acme Cloud') {
  const agent = request.agent(app);
  const regRes = await agent.post('/api/v1/auth/register').send({
    name: 'Admin User',
    email,
    password: 'Password1',
    workspaceName,
  });
  const workspaceId = regRes.body.data.user.workspace.id;

  const projectRes = await agent.post('/api/v1/projects').send({ name: 'web-app' });
  const projectId = projectRes.body.data.project.id;

  await agent.post('/api/v1/users').send({
    name: 'Team Member',
    email: `member-${email}`,
    password: 'Password1',
  });
  const memberAgent = request.agent(app);
  await memberAgent.post('/api/v1/auth/login').send({
    email: `member-${email}`,
    password: 'Password1',
  });

  return { agent, memberAgent, workspaceId, projectId };
}

async function seedBaseline7Days(agent, projectId, dailyAmount) {
  for (let day = 1; day <= 7; day += 1) {
    await agent.post('/api/v1/costs').send({
      project: projectId,
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: `2024-02-0${day}`,
      amount: dailyAmount,
    });
  }
}

describe('Workspace spike settings & configurable spike evaluation', () => {
  it('supports GET/PATCH workspace settings with role checks, validation (422), partial updates, and workspace isolation', async () => {
    const { agent: adminA, memberAgent: memberA } = await setupWorkspace(
      'adminA@acme.in',
      'Workspace A'
    );
    const { agent: adminB } = await setupWorkspace('adminB@beta.in', 'Workspace B');

    // Unauthenticated rejected
    expect((await request(app).get('/api/v1/workspace/settings')).status).toBe(401);

    // Defaults returned for both admin and member
    const getAdmin = await adminA.get('/api/v1/workspace/settings');
    expect(getAdmin.status).toBe(200);
    expect(getAdmin.body.data).toEqual({
      spikeAlertMultiplier: 2,
      spikeAlertMinimumAmount: 1847.85,
    });

    const getMember = await memberA.get('/api/v1/workspace/settings');
    expect(getMember.status).toBe(200);
    expect(getMember.body.data).toEqual({
      spikeAlertMultiplier: 2,
      spikeAlertMinimumAmount: 1847.85,
    });

    // Member gets 403 on PATCH
    const memberPatch = await memberA
      .patch('/api/v1/workspace/settings')
      .send({ spikeAlertMultiplier: 3 });
    expect(memberPatch.status).toBe(403);
    expect(memberPatch.body.error.code).toBe('FORBIDDEN');

    // Invalid bodies return 422 in standard error shape
    const invalidPayloads = [
      {},
      { spikeAlertMultiplier: 0.5 },
      { spikeAlertMultiplier: 21 },
      { spikeAlertMultiplier: '3' },
      { spikeAlertMinimumAmount: -1 },
      { spikeAlertMinimumAmount: 100.123 },
      { spikeAlertMinimumAmount: '100' },
    ];
    for (const payload of invalidPayloads) {
      const res = await adminA.patch('/api/v1/workspace/settings').send(payload);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    // Partial update preserves omitted field (multiplier updated, minimum preserved)
    const patch1 = await adminA
      .patch('/api/v1/workspace/settings')
      .send({ spikeAlertMultiplier: 3.5 });
    expect(patch1.status).toBe(200);
    expect(patch1.body.data).toEqual({
      spikeAlertMultiplier: 3.5,
      spikeAlertMinimumAmount: 1847.85,
    });

    // Second partial update preserves multiplier (minimum set to 0)
    const patch2 = await adminA
      .patch('/api/v1/workspace/settings')
      .send({ spikeAlertMinimumAmount: 0 });
    expect(patch2.status).toBe(200);
    expect(patch2.body.data).toEqual({
      spikeAlertMultiplier: 3.5,
      spikeAlertMinimumAmount: 0,
    });

    // Workspace B remains isolated with defaults
    const getB = await adminB.get('/api/v1/workspace/settings');
    expect(getB.status).toBe(200);
    expect(getB.body.data).toEqual({
      spikeAlertMultiplier: 2,
      spikeAlertMinimumAmount: 1847.85,
    });
  });

  it('falls back to defaults in evaluateSpikeAlerts when workspace fields are missing in DB', async () => {
    const { agent, workspaceId, projectId } = await setupWorkspace();

    await Workspace.updateOne(
      { _id: workspaceId },
      { $unset: { spikeAlertMultiplier: 1, spikeAlertMinimumAmountPaise: 1 } }
    );

    await seedBaseline7Days(agent, projectId, 1000);
    await agent.post('/api/v1/costs').send({
      project: projectId,
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: '2024-02-08',
      amount: 2500,
    });

    await alertsService.evaluate(workspaceId);
    const alerts = await Alert.find({ workspace: workspaceId, type: 'spike' }).lean();
    expect(alerts).toHaveLength(1);
    expect(alerts[0].meta).toMatchObject({
      dayTotal: 2500,
      threshold: 1847.85,
      multiplier: 2,
    });
  });

  it('uses overridden settings to create or prevent spike alerts, and honors minimum 0', async () => {
    const {
      agent: adminA,
      workspaceId: wsA,
      projectId: projA,
    } = await setupWorkspace('adminA@acme.in', 'Workspace A');
    const {
      agent: adminB,
      workspaceId: wsB,
      projectId: projB,
    } = await setupWorkspace('adminB@beta.in', 'Workspace B');

    // Workspace A: raising multiplier to 4 prevents spike alert for 2500 vs 1000 avg
    await adminA.patch('/api/v1/workspace/settings').send({ spikeAlertMultiplier: 4 });
    await seedBaseline7Days(adminA, projA, 1000);
    await adminA.post('/api/v1/costs').send({
      project: projA,
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: '2024-02-08',
      amount: 2500,
    });
    expect(await Alert.find({ workspace: wsA, type: 'spike' }).lean()).toHaveLength(0);

    // Lowering multiplier to 1.5 now triggers the spike alert
    await adminA.patch('/api/v1/workspace/settings').send({ spikeAlertMultiplier: 1.5 });
    await alertsService.evaluate(wsA);
    const alertsA = await Alert.find({ workspace: wsA, type: 'spike' }).lean();
    expect(alertsA).toHaveLength(1);
    expect(alertsA[0].meta.multiplier).toBe(1.5);

    // Workspace B: minimum amount 0 stays valid (not replaced by default 1847.85) and catches ₹50 spike
    await adminB.patch('/api/v1/workspace/settings').send({ spikeAlertMinimumAmount: 0 });
    await adminB.post('/api/v1/costs').send({
      project: projB,
      provider: 'GCP',
      service: 'Cloud Run',
      environment: 'dev',
      date: '2024-02-08',
      amount: 50,
    });
    const alertsB = await Alert.find({ workspace: wsB, type: 'spike' }).lean();
    expect(alertsB).toHaveLength(1);
    expect(alertsB[0].meta).toMatchObject({
      dayTotal: 50,
      threshold: 0,
      multiplier: 2,
    });
  });
});
