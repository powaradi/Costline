import request from 'supertest';
import { app } from '../src/app.js';
import { Alert } from '../src/models/alert.js';
import { Budget } from '../src/models/budget.js';
import { CostEntry } from '../src/models/cost-entry.js';
import { Project } from '../src/models/project.js';
import { Saving } from '../src/models/saving.js';
import { User } from '../src/models/user.js';
import { Workspace } from '../src/models/workspace.js';
import {
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_PASSWORD,
  DEMO_MEMBER_EMAIL,
  DEMO_MEMBER_PASSWORD,
  seedDemoWorkspace,
} from '../src/services/demo-service.js';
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

describe('CLI seed service (seedDemoWorkspace)', () => {
  it('creates demo workspace, admin + member logins, demo collections, and alerts', async () => {
    const firstRun = await seedDemoWorkspace({ nodeEnv: 'development' });

    expect(firstRun.counts).toEqual({
      workspaces: 1,
      users: 2,
      projects: 3,
      costEntries: 271,
      budgets: 3,
      alerts: firstRun.counts.alerts,
      savings: 3,
    });
    expect(firstRun.counts.alerts).toBeGreaterThanOrEqual(3);
    expect(firstRun.logins).toEqual([
      { email: DEMO_ADMIN_EMAIL, role: 'admin' },
      { email: DEMO_MEMBER_EMAIL, role: 'member' },
    ]);

    const [wsCount, userCount, projCount, costCount, budgetCount, alertCount, savingCount] =
      await Promise.all([
        Workspace.countDocuments({ _id: firstRun.workspaceId }),
        User.countDocuments({ workspace: firstRun.workspaceId }),
        Project.countDocuments({ workspace: firstRun.workspaceId }),
        CostEntry.countDocuments({ workspace: firstRun.workspaceId }),
        Budget.countDocuments({ workspace: firstRun.workspaceId }),
        Alert.countDocuments({ workspace: firstRun.workspaceId }),
        Saving.countDocuments({ workspace: firstRun.workspaceId }),
      ]);

    expect(wsCount).toBe(1);
    expect(userCount).toBe(2);
    expect(projCount).toBe(3);
    expect(costCount).toBe(271);
    expect(budgetCount).toBe(3);
    expect(alertCount).toBeGreaterThanOrEqual(3);
    expect(savingCount).toBe(3);

    // Both seeded users can authenticate
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: DEMO_ADMIN_EMAIL,
      password: DEMO_ADMIN_PASSWORD,
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.data.user.role).toBe('admin');

    const memberLogin = await request(app).post('/api/v1/auth/login').send({
      email: DEMO_MEMBER_EMAIL,
      password: DEMO_MEMBER_PASSWORD,
    });
    expect(memberLogin.status).toBe(200);
    expect(memberLogin.body.data.user.role).toBe('member');
  });

  it('is idempotent when run twice and preserves non-demo entries', async () => {
    const firstRun = await seedDemoWorkspace({ nodeEnv: 'development' });
    const webApp = await Project.findOne({ workspace: firstRun.workspaceId, name: 'web-app' });

    await CostEntry.create({
      workspace: firstRun.workspaceId,
      project: webApp._id,
      provider: 'AWS',
      service: 'Route53',
      environment: 'prod',
      date: new Date('2026-12-01T00:00:00.000Z'),
      amountPaise: 50000,
      notes: 'Manual entry must survive re-seed',
      source: 'manual',
    });

    const secondRun = await seedDemoWorkspace({ nodeEnv: 'development' });

    expect(secondRun.workspaceId).toBe(firstRun.workspaceId);
    expect(secondRun.counts.workspaces).toBe(1);
    expect(secondRun.counts.users).toBe(2);
    expect(secondRun.counts.projects).toBe(3);
    expect(secondRun.counts.costEntries).toBe(272);
    expect(secondRun.counts.budgets).toBe(3);
    expect(secondRun.counts.savings).toBe(3);
    expect(secondRun.counts.alerts).toBeGreaterThanOrEqual(3);
  });

  it('repairs orphaned demo users if the workspace document was deleted', async () => {
    const firstRun = await seedDemoWorkspace({ nodeEnv: 'development' });
    await Workspace.deleteOne({ _id: firstRun.workspaceId });

    const recoveredRun = await seedDemoWorkspace({ nodeEnv: 'development' });

    expect(recoveredRun.workspaceId).not.toBe(firstRun.workspaceId);
    expect(recoveredRun.counts.workspaces).toBe(1);
    expect(recoveredRun.counts.users).toBe(2);
    expect(recoveredRun.counts.projects).toBe(3);
    expect(recoveredRun.counts.alerts).toBeGreaterThanOrEqual(3);
  });

  it('refuses to run when NODE_ENV is production', async () => {
    await expect(seedDemoWorkspace({ nodeEnv: 'production' })).rejects.toThrow(/production/i);
    expect(await Workspace.countDocuments()).toBe(0);
    expect(await User.countDocuments()).toBe(0);
  });
});
