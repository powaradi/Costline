import bcrypt from 'bcryptjs';
import { Alert } from '../models/alert.js';
import { Budget } from '../models/budget.js';
import { CostEntry } from '../models/cost-entry.js';
import { Project } from '../models/project.js';
import { Saving } from '../models/saving.js';
import { User } from '../models/user.js';
import { Workspace } from '../models/workspace.js';
import { getCurrentUtcMonth, shiftUtcDays } from '../utils/date.js';
import * as alertsService from './alerts-service.js';

const DEMO_SEED = 20261219;
const BCRYPT_ROUNDS = 10;

export const DEMO_WORKSPACE_NAME = 'Costline Demo Workspace';
export const DEMO_ADMIN_EMAIL = 'demo@costline.local';
export const DEMO_ADMIN_PASSWORD = process.env.DEMO_ADMIN_PASSWORD || 'Demo@12345'; // Local demo only
export const DEMO_MEMBER_EMAIL = 'member@costline.local';
export const DEMO_MEMBER_PASSWORD = process.env.DEMO_MEMBER_PASSWORD || 'Member@12345'; // Local demo only

// Deterministic Mulberry32 PRNG so demo data is reproducible across runs
function createSeededRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomIntPaise(rng, minRupees, maxRupees) {
  const rupees = minRupees + rng() * (maxRupees - minRupees);
  return Math.round(rupees * 100);
}

const DEMO_PROJECT_SPECS = [
  {
    name: 'web-app',
    description: 'Customer-facing API and web cluster',
    services: [
      { provider: 'AWS', service: 'EC2', environment: 'prod', min: 650, max: 1100 },
      { provider: 'AWS', service: 'RDS', environment: 'prod', min: 450, max: 750 },
      { provider: 'AWS', service: 'S3', environment: 'staging', min: 80, max: 180 },
    ],
  },
  {
    name: 'data-pipeline',
    description: 'ETL jobs and analytics warehouse',
    services: [
      { provider: 'GCP', service: 'BigQuery', environment: 'prod', min: 250, max: 450 },
      { provider: 'AWS', service: 'S3', environment: 'prod', min: 150, max: 260 },
      { provider: 'GCP', service: 'Compute Engine', environment: 'staging', min: 120, max: 220 },
    ],
  },
  {
    name: 'ml-experiments',
    description: 'Model training and inference sandboxes',
    services: [
      { provider: 'Azure', service: 'Azure VM', environment: 'dev', min: 300, max: 600 },
      { provider: 'GCP', service: 'Compute Engine', environment: 'dev', min: 220, max: 480 },
      { provider: 'Other', service: 'Weights & Biases', environment: 'prod', min: 140, max: 220 },
    ],
  },
];

export async function resetDemoData(workspaceId, { reevaluate = true } = {}) {
  const [entriesResult, budgetsResult, alertsResult, savingsResult] = await Promise.all([
    CostEntry.deleteMany({ workspace: workspaceId, source: 'demo' }),
    Budget.deleteMany({ workspace: workspaceId, source: 'demo' }),
    Alert.deleteMany({ workspace: workspaceId, source: 'demo' }),
    Saving.deleteMany({ workspace: workspaceId, source: 'demo' }),
  ]);

  const demoProjects = await Project.find({ workspace: workspaceId, source: 'demo' }).lean();
  let deletedProjects = 0;

  for (const project of demoProjects) {
    const [hasEntries, hasBudgets, hasSavings] = await Promise.all([
      CostEntry.exists({ workspace: workspaceId, project: project._id }),
      Budget.exists({ workspace: workspaceId, project: project._id }),
      Saving.exists({ workspace: workspaceId, project: project._id }),
    ]);

    if (!hasEntries && !hasBudgets && !hasSavings) {
      await Alert.deleteMany({ workspace: workspaceId, project: project._id });
      await Project.deleteOne({ _id: project._id, workspace: workspaceId });
      deletedProjects += 1;
    }
  }

  if (reevaluate) {
    await alertsService.evaluate(workspaceId);
  }

  return {
    deletedEntries: entriesResult.deletedCount,
    deletedBudgets: budgetsResult.deletedCount,
    deletedAlerts: alertsResult.deletedCount,
    deletedSavings: savingsResult.deletedCount,
    deletedProjects,
  };
}

export async function seedDemoData(workspaceId) {
  await resetDemoData(workspaceId, { reevaluate: false });

  const rng = createSeededRng(DEMO_SEED);
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const currentMonth = getCurrentUtcMonth(todayUtc);

  const projectDocs = new Map();
  for (const spec of DEMO_PROJECT_SPECS) {
    let project = await Project.findOne({ workspace: workspaceId, name: spec.name }).lean();
    if (!project) {
      project = await Project.create({
        workspace: workspaceId,
        name: spec.name,
        description: spec.description,
        source: 'demo',
      });
    }
    projectDocs.set(spec.name, project);
  }

  const entries = [];
  const currentMonthTotalsPaise = {
    'web-app': 0,
    'data-pipeline': 0,
    'ml-experiments': 0,
  };

  for (let daysAgo = 89; daysAgo >= 0; daysAgo -= 1) {
    const date = shiftUtcDays(todayUtc, -daysAgo);
    const entryMonth = getCurrentUtcMonth(date);

    for (const spec of DEMO_PROJECT_SPECS) {
      const projectId = projectDocs.get(spec.name)._id;
      const serviceChoice = spec.services[Math.floor(rng() * spec.services.length)];
      const amountPaise = randomIntPaise(rng, serviceChoice.min, serviceChoice.max);

      entries.push({
        workspace: workspaceId,
        project: projectId,
        provider: serviceChoice.provider,
        service: serviceChoice.service,
        environment: serviceChoice.environment,
        date,
        amountPaise,
        notes: 'Seeded daily infrastructure usage',
        source: 'demo',
      });

      if (entryMonth === currentMonth) {
        currentMonthTotalsPaise[spec.name] += amountPaise;
      }

      // Inject one clear cost spike on data-pipeline 10 days ago (> 2x 7-day avg and > ₹1,847.85)
      if (spec.name === 'data-pipeline' && daysAgo === 10) {
        const spikePaise = 850000;
        entries.push({
          workspace: workspaceId,
          project: projectId,
          provider: 'GCP',
          service: 'BigQuery',
          environment: 'prod',
          date,
          amountPaise: spikePaise,
          notes: 'Unpartitioned backfill query spike',
          source: 'demo',
        });

        if (entryMonth === currentMonth) {
          currentMonthTotalsPaise['data-pipeline'] += spikePaise;
        }
      }
    }
  }

  await CostEntry.insertMany(entries, { ordered: false });

  // Set budgets for current month: web-app ~90% (warning), data-pipeline >100% (over), ml-experiments ~50% (ok)
  const webAppBudgetPaise = Math.max(100, Math.round(currentMonthTotalsPaise['web-app'] / 0.9));
  const dataPipelineBudgetPaise = Math.max(
    100,
    Math.round(currentMonthTotalsPaise['data-pipeline'] * 0.78)
  );
  const mlBudgetPaise = Math.max(100, Math.round(currentMonthTotalsPaise['ml-experiments'] * 2));

  const budgetSpecs = [
    { name: 'web-app', amountPaise: webAppBudgetPaise },
    { name: 'data-pipeline', amountPaise: dataPipelineBudgetPaise },
    { name: 'ml-experiments', amountPaise: mlBudgetPaise },
  ];

  let budgetsCreated = 0;
  for (const item of budgetSpecs) {
    const projectId = projectDocs.get(item.name)._id;
    await Budget.findOneAndUpdate(
      { workspace: workspaceId, project: projectId, month: currentMonth },
      { $set: { amountPaise: item.amountPaise, source: 'demo' } },
      { upsert: true, new: true }
    );
    budgetsCreated += 1;
  }

  const savingsDocs = await Saving.insertMany([
    {
      workspace: workspaceId,
      project: projectDocs.get('web-app')._id,
      title: 'Purchase 1-year Compute Savings Plan for prod EC2',
      description: 'Commit baseline web-app capacity to reduce on-demand compute spend.',
      estimatedMonthlySavingPaise: 425000,
      status: 'open',
      source: 'demo',
    },
    {
      workspace: workspaceId,
      project: projectDocs.get('data-pipeline')._id,
      title: 'Partition and cluster BigQuery event tables',
      description: 'Avoid full-table scans on daily ETL backfill queries.',
      estimatedMonthlySavingPaise: 310000,
      status: 'in_progress',
      source: 'demo',
    },
    {
      workspace: workspaceId,
      project: projectDocs.get('ml-experiments')._id,
      title: 'Auto-shutdown idle dev GPU VMs after 19:00 IST',
      description: 'Schedule nightly stop policies on non-production training instances.',
      estimatedMonthlySavingPaise: 195000,
      status: 'done',
      source: 'demo',
    },
  ]);

  await alertsService.evaluate(workspaceId);
  const alertsCount = await Alert.countDocuments({ workspace: workspaceId, status: 'open' });

  return {
    projects: DEMO_PROJECT_SPECS.map((s) => s.name),
    entriesCreated: entries.length,
    budgetsCreated,
    savingsCreated: savingsDocs.length,
    openAlerts: alertsCount,
  };
}

/**
 * Idempotently ensures a local demo workspace, admin user, and member user exist,
 * then clears and recreates only `source: 'demo'` records via `seedDemoData`.
 */
export async function seedDemoWorkspace({ nodeEnv = process.env.NODE_ENV } = {}) {
  if (nodeEnv === 'production') {
    throw new Error('Refusing to run demo seed script when NODE_ENV is production');
  }

  let adminUser = await User.findOne({ email: DEMO_ADMIN_EMAIL }).lean();
  let workspaceDoc = adminUser?.workspace
    ? await Workspace.findOne({ _id: adminUser.workspace }).lean()
    : null;

  let memberUser = await User.findOne({ email: DEMO_MEMBER_EMAIL }).lean();
  if (!workspaceDoc && memberUser?.workspace) {
    workspaceDoc = await Workspace.findOne({ _id: memberUser.workspace }).lean();
  }

  if (!workspaceDoc) {
    workspaceDoc = await Workspace.create({
      name: DEMO_WORKSPACE_NAME,
      currency: 'INR',
    });
  }

  const workspaceId = workspaceDoc._id;

  if (!adminUser) {
    const passwordHash = await bcrypt.hash(DEMO_ADMIN_PASSWORD, BCRYPT_ROUNDS);
    adminUser = await User.create({
      name: 'Demo Admin',
      email: DEMO_ADMIN_EMAIL,
      passwordHash,
      role: 'admin',
      mustChangePassword: false,
      workspace: workspaceId,
    });
  } else if (String(adminUser.workspace) !== String(workspaceId)) {
    await User.updateOne({ _id: adminUser._id }, { $set: { workspace: workspaceId } });
  }

  if (!memberUser) {
    const passwordHash = await bcrypt.hash(DEMO_MEMBER_PASSWORD, BCRYPT_ROUNDS);
    memberUser = await User.create({
      name: 'Demo Member',
      email: DEMO_MEMBER_EMAIL,
      passwordHash,
      role: 'member',
      mustChangePassword: false,
      workspace: workspaceId,
    });
  } else if (String(memberUser.workspace) !== String(workspaceId)) {
    await User.updateOne({ _id: memberUser._id }, { $set: { workspace: workspaceId } });
  }

  await seedDemoData(workspaceId);

  const [workspaces, users, projects, costEntries, budgets, alerts, savings] = await Promise.all([
    Workspace.countDocuments({ _id: workspaceId }),
    User.countDocuments({ workspace: workspaceId }),
    Project.countDocuments({ workspace: workspaceId }),
    CostEntry.countDocuments({ workspace: workspaceId }),
    Budget.countDocuments({ workspace: workspaceId }),
    Alert.countDocuments({ workspace: workspaceId }),
    Saving.countDocuments({ workspace: workspaceId }),
  ]);

  return {
    workspaceId: workspaceId.toString(),
    workspaceName: workspaceDoc.name,
    logins: [
      { email: DEMO_ADMIN_EMAIL, role: 'admin' },
      { email: DEMO_MEMBER_EMAIL, role: 'member' },
    ],
    counts: {
      workspaces,
      users,
      projects,
      costEntries,
      budgets,
      alerts,
      savings,
    },
  };
}
