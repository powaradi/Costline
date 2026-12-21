import request from 'supertest';
import { app } from '../src/app.js';
import { Alert } from '../src/models/alert.js';
import { Budget } from '../src/models/budget.js';
import { CostEntry } from '../src/models/cost-entry.js';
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

  const p1 = await agent.post('/api/v1/projects').send({ name: 'web-app' });
  const p2 = await agent.post('/api/v1/projects').send({ name: 'data-pipeline' });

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

  return {
    agent,
    memberAgent,
    workspaceId,
    webAppId: p1.body.data.project.id,
    pipelineId: p2.body.data.project.id,
  };
}

describe('B3: Budgets, Analytics, Alerts, Savings, Reports, Demo Data', () => {
  it('A3-01 lists historical open alerts after their project is deleted', async () => {
    const { agent, workspaceId, webAppId } = await setupWorkspace();
    const alert = await Alert.create({
      workspace: workspaceId,
      project: webAppId,
      month: '2026-12',
      type: 'budget_80',
      severity: 'warning',
      message: 'web-app reached 80% of its budget',
    });

    await agent.delete(`/api/v1/projects/${webAppId}`).expect(200);
    const res = await agent.get('/api/v1/alerts?status=open').expect(200);
    expect(res.body.data).toContainEqual(expect.objectContaining({ id: alert.id, project: null }));
    const ack = await agent.patch(`/api/v1/alerts/${alert.id}/acknowledge`).expect(200);
    expect(ack.body.data.alert).toMatchObject({ status: 'acknowledged', project: null });
  });

  it('A3-02 excludes a deleted project budget from the monthly summary', async () => {
    const { agent, workspaceId, webAppId, pipelineId } = await setupWorkspace();
    const summary = '/api/v1/analytics/summary?month=2026-12';
    await agent
      .put('/api/v1/budgets')
      .send({ project: webAppId, month: '2026-12', amount: 1000 })
      .expect(200);
    const before = await agent.get(summary).expect(200);
    expect(before.body.data.totalBudget).toBe(1000);

    await agent.delete(`/api/v1/projects/${webAppId}`).expect(200);
    const after = await agent.get(summary).expect(200);
    expect(after.body.data.totalBudget).toBe(0);
    expect(await Budget.exists({ workspace: workspaceId, project: webAppId })).toBeNull();

    // Simulate a budget left behind before cleanup was introduced.
    await Budget.create([
      { workspace: workspaceId, project: webAppId, month: '2026-12', amountPaise: 100000 },
      { workspace: workspaceId, project: pipelineId, month: '2026-12', amountPaise: 25000 },
    ]);
    const mixed = await agent.get(summary).expect(200);
    expect(mixed.body.data.totalBudget).toBe(250);
  });

  it('manages budgets with admin-only writes, burn statuses, and workspace isolation', async () => {
    const { agent, memberAgent, webAppId, pipelineId } = await setupWorkspace();
    const { agent: agentB, webAppId: projectBId } = await setupWorkspace(
      'adminB@beta.in',
      'Beta Cloud'
    );

    // Seed costs in 2026-11
    await agent.post('/api/v1/costs').send({
      project: webAppId,
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: '2026-11-10',
      amount: 850,
    });
    await agent.post('/api/v1/costs').send({
      project: pipelineId,
      provider: 'GCP',
      service: 'BigQuery',
      environment: 'prod',
      date: '2026-11-12',
      amount: 1200,
    });

    // Member cannot upsert budget
    const memberPut = await memberAgent.put('/api/v1/budgets').send({
      project: webAppId,
      month: '2026-11',
      amount: 1000,
    });
    expect(memberPut.status).toBe(403);

    // Admin upserts budgets: web-app at 85% (warning), data-pipeline at 120% (over)
    const put1 = await agent.put('/api/v1/budgets').send({
      project: webAppId,
      month: '2026-11',
      amount: 1000,
    });
    expect(put1.status).toBe(200);
    const budgetId = put1.body.data.budget.id;

    await agent.put('/api/v1/budgets').send({
      project: pipelineId,
      month: '2026-11',
      amount: 1000,
    });

    // Upsert updates existing budget cleanly
    await agent.put('/api/v1/budgets').send({
      project: webAppId,
      month: '2026-11',
      amount: 1000,
    });

    // Workspace B cannot create budget for Workspace A's project or delete Workspace A's budget
    expect(
      (
        await agentB.put('/api/v1/budgets').send({
          project: webAppId,
          month: '2026-11',
          amount: 500,
        })
      ).status
    ).toBe(404);
    expect((await agentB.delete(`/api/v1/budgets/${budgetId}`)).status).toBe(404);

    // Member can view budgets
    const listRes = await memberAgent.get('/api/v1/budgets?month=2026-11');
    expect(listRes.status).toBe(200);
    const webItem = listRes.body.data.find((b) => b.project.id === webAppId);
    const pipeItem = listRes.body.data.find((b) => b.project.id === pipelineId);
    expect(webItem).toMatchObject({ budget: 1000, spent: 850, burnPercent: 85, status: 'warning' });
    expect(pipeItem).toMatchObject({ budget: 1000, spent: 1200, burnPercent: 120, status: 'over' });

    // Workspace B sees only its own projects
    const listB = await agentB.get('/api/v1/budgets?month=2026-11');
    expect(listB.body.data.some((b) => b.project.id === projectBId)).toBe(true);
    expect(listB.body.data.some((b) => b.project.id === webAppId)).toBe(false);

    // Admin deletes budget
    expect((await agent.delete(`/api/v1/budgets/${budgetId}`)).status).toBe(200);
  });

  it('computes analytics summary, 6-month trend (leap-year Feb), breakdown, top-drivers, and monthly CSV report', async () => {
    const { agent, webAppId, pipelineId } = await setupWorkspace();
    const { agent: agentB, webAppId: projectBId } = await setupWorkspace(
      'adminB@beta.in',
      'Beta Cloud'
    );

    // Workspace B data should never leak into Workspace A analytics
    await agentB.post('/api/v1/costs').send({
      project: projectBId,
      provider: 'Azure',
      service: 'Azure VM',
      environment: 'prod',
      date: '2024-02-15',
      amount: 99999,
    });

    // Fixture data in Jan & Feb 2024 (leap year: 29 days in Feb 2024)
    await agent.post('/api/v1/costs').send({
      project: webAppId,
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: '2024-01-10',
      amount: 1000,
    });
    await agent.post('/api/v1/costs').send({
      project: webAppId,
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: '2024-02-01',
      amount: 1500,
    });
    await agent.post('/api/v1/costs').send({
      project: pipelineId,
      provider: 'GCP',
      service: 'BigQuery',
      environment: 'staging',
      date: '2024-02-29',
      amount: 500,
    });
    await agent.put('/api/v1/budgets').send({
      project: webAppId,
      month: '2024-02',
      amount: 4000,
    });

    const summaryRes = await agent.get('/api/v1/analytics/summary?month=2024-02');
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data).toMatchObject({
      month: '2024-02',
      monthToDate: 2000,
      previousMonthSamePeriod: 1000,
      changePercent: 100,
      forecast: 2000,
      totalBudget: 4000,
      burnPercent: 50,
      topProject: { id: webAppId, name: 'web-app', amount: 1500 },
    });

    const trendRes = await agent.get('/api/v1/analytics/trend?months=6&month=2024-02');
    expect(trendRes.status).toBe(200);
    expect(trendRes.body.data.monthly).toHaveLength(6);
    expect(trendRes.body.data.monthly[0]).toEqual({ month: '2023-09', totalAmount: 0 });
    expect(trendRes.body.data.monthly[4]).toEqual({ month: '2024-01', totalAmount: 1000 });
    expect(trendRes.body.data.monthly[5]).toEqual({ month: '2024-02', totalAmount: 2000 });
    expect(trendRes.body.data.daily).toHaveLength(29);
    expect(trendRes.body.data.daily[0]).toEqual({ date: '2024-02-01', totalAmount: 1500 });
    expect(trendRes.body.data.daily[28]).toEqual({ date: '2024-02-29', totalAmount: 500 });

    const breakdownRes = await agent.get(
      '/api/v1/analytics/breakdown?by=provider&from=2024-02-01&to=2024-02-29'
    );
    expect(breakdownRes.status).toBe(200);
    expect(breakdownRes.body.data).toEqual([
      { key: 'AWS', label: 'AWS', totalAmount: 1500, percent: 75 },
      { key: 'GCP', label: 'GCP', totalAmount: 500, percent: 25 },
    ]);

    const driversRes = await agent.get('/api/v1/analytics/top-drivers?month=2024-02&limit=5');
    expect(driversRes.status).toBe(200);
    expect(driversRes.body.data[0]).toMatchObject({
      provider: 'AWS',
      service: 'EC2',
      project: { id: webAppId, name: 'web-app' },
      totalAmount: 1500,
      previousAmount: 1000,
      changePercent: 50,
    });

    const reportRes = await agent.get('/api/v1/reports/monthly.csv?month=2024-02');
    expect(reportRes.status).toBe(200);
    expect(reportRes.headers['content-type']).toContain('text/csv');
    expect(reportRes.headers['content-disposition']).toContain('costline-report-2024-02.csv');
    expect(reportRes.text).toContain('Month-to-Date Spend (INR),2000.00');
    expect(reportRes.text).toContain('2024-02-29,GCP,BigQuery,data-pipeline,staging,500.00');
  });

  it('evaluates budget & cross-month spike alerts idempotently and supports acknowledge & count', async () => {
    const { agent, memberAgent, workspaceId, webAppId } = await setupWorkspace();
    const { agent: agentB } = await setupWorkspace('adminB@beta.in', 'Beta Cloud');

    // Previous 7 days in Jan (Jan 25..31) at 500/day, then spike on Feb 1 (first day of month!)
    for (let day = 25; day <= 31; day += 1) {
      await agent.post('/api/v1/costs').send({
        project: webAppId,
        provider: 'AWS',
        service: 'EC2',
        environment: 'prod',
        date: `2024-01-${day}`,
        amount: 500,
      });
    }
    await agent.post('/api/v1/costs').send({
      project: webAppId,
      provider: 'AWS',
      service: 'EC2',
      environment: 'prod',
      date: '2024-02-01',
      amount: 2500,
    });
    await agent.put('/api/v1/budgets').send({
      project: webAppId,
      month: '2024-02',
      amount: 2000,
    });

    // Re-run evaluate multiple times to verify idempotency
    await alertsService.evaluate(workspaceId);
    await alertsService.evaluate(workspaceId);

    const alertsInDb = await Alert.find({ workspace: workspaceId }).lean();
    expect(alertsInDb).toHaveLength(3); // budget_80, budget_100, spike

    const countBefore = await memberAgent.get('/api/v1/alerts/count');
    expect(countBefore.status).toBe(200);
    expect(countBefore.body.data.count).toBe(3);

    const listRes = await memberAgent.get('/api/v1/alerts?status=open&type=spike');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    const spikeAlertId = listRes.body.data[0].id;

    // Workspace B gets 404 for Workspace A's alert
    expect((await agentB.patch(`/api/v1/alerts/${spikeAlertId}/acknowledge`)).status).toBe(404);

    // Member can acknowledge
    const ackRes = await memberAgent.patch(`/api/v1/alerts/${spikeAlertId}/acknowledge`);
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.data.alert.status).toBe('acknowledged');

    // Re-evaluating does NOT reopen or duplicate the acknowledged alert
    await alertsService.evaluate(workspaceId);
    const countAfter = await memberAgent.get('/api/v1/alerts/count');
    expect(countAfter.body.data.count).toBe(2);
  });

  it('supports savings CRUD, summary totals, and workspace isolation', async () => {
    const { memberAgent, webAppId } = await setupWorkspace();
    const { agent: agentB } = await setupWorkspace('adminB@beta.in', 'Beta Cloud');

    const createOpen = await memberAgent.post('/api/v1/savings').send({
      project: webAppId,
      title: 'Rightsize RDS',
      estimatedMonthlySaving: 1200.5,
      status: 'open',
    });
    expect(createOpen.status).toBe(201);
    const savingId = createOpen.body.data.saving.id;

    await memberAgent.post('/api/v1/savings').send({
      title: 'Delete unattached EBS volumes',
      estimatedMonthlySaving: 450.25,
      status: 'done',
    });

    const summaryRes = await memberAgent.get('/api/v1/savings/summary');
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data).toEqual({
      open: 1200.5,
      inProgress: 0,
      done: 450.25,
      total: 1650.75,
    });

    // Workspace B isolation
    expect((await agentB.get(`/api/v1/savings/${savingId}`)).status).toBe(404);
    expect((await agentB.put(`/api/v1/savings/${savingId}`).send({ status: 'done' })).status).toBe(
      404
    );
    expect((await agentB.delete(`/api/v1/savings/${savingId}`)).status).toBe(404);

    // Update & delete
    const updateRes = await memberAgent
      .put(`/api/v1/savings/${savingId}`)
      .send({ status: 'in_progress' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.saving.status).toBe('in_progress');

    expect((await memberAgent.delete(`/api/v1/savings/${savingId}`)).status).toBe(200);
  });

  it('seeds deterministic demo data producing >= 3 alerts and resets ONLY demo data', async () => {
    const { agent, memberAgent, webAppId } = await setupWorkspace();

    // Create a manual cost entry and manual saving that MUST survive demo reset
    await agent.post('/api/v1/costs').send({
      project: webAppId,
      provider: 'AWS',
      service: 'Route53',
      environment: 'prod',
      date: '2026-12-01',
      amount: 125,
      notes: 'Keep me on reset',
    });
    await agent.post('/api/v1/savings').send({
      title: 'Manual saving idea',
      estimatedMonthlySaving: 300,
    });
    await agent.put('/api/v1/budgets').send({
      project: webAppId,
      month: '2026-12',
      amount: 100,
    });

    // Member gets 403 on demo endpoints
    expect((await memberAgent.post('/api/v1/demo/seed')).status).toBe(403);
    expect((await memberAgent.delete('/api/v1/demo/reset')).status).toBe(403);

    const seedRes = await agent.post('/api/v1/demo/seed');
    expect(seedRes.status).toBe(201);
    expect(seedRes.body.data.projects).toEqual(['web-app', 'data-pipeline', 'ml-experiments']);
    expect(seedRes.body.data.openAlerts).toBeGreaterThanOrEqual(3);

    // Analytics endpoints return realistic seeded data
    const summaryRes = await agent.get('/api/v1/analytics/summary');
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.monthToDate).toBeGreaterThan(0);
    expect(summaryRes.body.data.totalBudget).toBeGreaterThan(0);

    const trendRes = await agent.get('/api/v1/analytics/trend?months=6');
    expect(trendRes.status).toBe(200);
    expect(trendRes.body.data.monthly).toHaveLength(6);

    const breakdownRes = await agent.get('/api/v1/analytics/breakdown?by=provider');
    expect(breakdownRes.status).toBe(200);
    expect(breakdownRes.body.data.length).toBeGreaterThanOrEqual(3);

    const driversRes = await agent.get('/api/v1/analytics/top-drivers?limit=5');
    expect(driversRes.status).toBe(200);
    expect(driversRes.body.data.length).toBeGreaterThan(0);

    // Reset removes ONLY demo data and preserves manual budget/alerts
    const resetRes = await agent.delete('/api/v1/demo/reset');
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.deletedEntries).toBeGreaterThan(200);

    const remainingCosts = await agent.get('/api/v1/costs');
    expect(remainingCosts.body.meta.total).toBe(1);
    expect(remainingCosts.body.data[0].service).toBe('Route53');

    const remainingSavings = await agent.get('/api/v1/savings');
    expect(remainingSavings.body.meta.total).toBe(1);
    expect(remainingSavings.body.data[0].title).toBe('Manual saving idea');

    const remainingAlerts = await agent.get('/api/v1/alerts');
    expect(remainingAlerts.body.data.some((a) => a.type === 'budget_100')).toBe(true);
  });
});

describe('Activity 4: alert evaluation', () => {
  const costFields = { provider: 'AWS', service: 'EC2', environment: 'prod' };

  function addCost(agent, project, date, amount) {
    return agent.post('/api/v1/costs').send({ ...costFields, project, date, amount }).expect(201);
  }

  it('A4-01 raises budget alerts at 80% and 100% and resets spend at the UTC month boundary', async () => {
    const { agent, workspaceId, webAppId } = await setupWorkspace();
    for (const month of ['2024-01', '2024-02']) {
      await agent.put('/api/v1/budgets').send({ project: webAppId, month, amount: 100 }).expect(200);
    }

    const warning = { type: 'budget_80', severity: 'warning', month: '2024-01' };
    const critical = { type: 'budget_100', severity: 'critical', month: '2024-01' };
    // Totals: 79.99, 80.00, 80.01, 99.99, 100.00, 100.01, then 0.01 in February.
    for (const [date, amount, expected] of [
      ['2024-01-31', 79.99, []],
      ['2024-01-31', 0.01, [warning]],
      ['2024-01-31', 0.01, [warning]],
      ['2024-01-31', 19.98, [warning]],
      ['2024-01-31', 0.01, [warning, critical]],
      ['2024-01-31', 0.01, [warning, critical]],
      ['2024-02-01', 0.01, [warning, critical]],
    ]) {
      await addCost(agent, webAppId, date, amount);
      const alerts = await Alert.find({ workspace: workspaceId, project: webAppId }).lean();
      expect(alerts).toHaveLength(expected.length);
      for (const item of expected) {
        expect(alerts).toContainEqual(expect.objectContaining(item));
      }
    }
  });

  it('A4-02 combines same-day costs and applies the strict seven-day spike threshold across months', async () => {
    const { agent, workspaceId, webAppId } = await setupWorkspace();
    for (let day = 25; day <= 31; day += 1) {
      await addCost(agent, webAppId, `2024-01-${day}`, 1000);
    }

    const filter = { workspace: workspaceId, project: webAppId, type: 'spike' };
    await addCost(agent, webAppId, '2024-02-01', 2000);
    expect(await Alert.countDocuments(filter)).toBe(0);

    await addCost(agent, webAppId, '2024-02-01', 0.01);
    const spikes = await Alert.find(filter).lean();
    expect(spikes).toHaveLength(1);
    expect(spikes[0]).toMatchObject({
      severity: 'critical',
      month: '2024-02',
      day: new Date('2024-02-01T00:00:00Z'),
      meta: { dayTotal: 2000.01, previous7DayAverage: 1000 },
    });
  });

  it('A4-03 evaluates only the requested workspace when both qualify for alerts', async () => {
    const a = await setupWorkspace();
    const b = await setupWorkspace('adminB@beta.in', 'Beta Cloud');
    // API writes would evaluate both workspaces before the isolation check.
    for (const { workspaceId, webAppId } of [a, b]) {
      const scope = { workspace: workspaceId, project: webAppId };
      await Budget.create({ ...scope, month: '2024-02', amountPaise: 200000 });
      await CostEntry.create({
        ...scope,
        ...costFields,
        date: new Date('2024-02-01T00:00:00Z'),
        amountPaise: 250000,
      });
    }

    async function checkAlerts({ workspaceId, webAppId }) {
      const alerts = await Alert.find({ workspace: workspaceId }).sort({ type: 1 }).lean();
      expect(alerts.map((alert) => alert.type)).toEqual(['budget_100', 'budget_80', 'spike']);
      for (const alert of alerts) {
        expect(alert.project.toString()).toBe(webAppId);
      }
      return alerts.map((alert) => alert._id.toString());
    }

    await alertsService.evaluate(a.workspaceId);
    const originalIds = await checkAlerts(a);
    expect(await Alert.countDocuments({ workspace: b.workspaceId })).toBe(0);

    await alertsService.evaluate(b.workspaceId);
    await checkAlerts(b);
    expect(await checkAlerts(a)).toEqual(originalIds);
  });
});
