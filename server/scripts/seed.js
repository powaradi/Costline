import { connectDb, disconnectDb } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { seedDemoWorkspace } from '../src/services/demo-service.js';

async function main() {
  if (env.NODE_ENV === 'production') {
    process.stderr.write('Refusing to run demo seed script in production (NODE_ENV=production).\n');
    process.exitCode = 1;
    return;
  }

  try {
    await connectDb(env.MONGODB_URI);
    const summary = await seedDemoWorkspace({ nodeEnv: env.NODE_ENV });

    process.stdout.write(
      `Seeded demo workspace "${summary.workspaceName}" (${summary.workspaceId}):\n`
    );
    process.stdout.write(
      `  workspaces: ${summary.counts.workspaces}, users: ${summary.counts.users}, projects: ${summary.counts.projects}, costEntries: ${summary.counts.costEntries}, budgets: ${summary.counts.budgets}, alerts: ${summary.counts.alerts}, savings: ${summary.counts.savings}\n`
    );
    process.stdout.write('  Demo logins (local demos only):\n');
    for (const login of summary.logins) {
      process.stdout.write(`    - ${login.email} (${login.role})\n`);
    }
  } catch (err) {
    process.stderr.write(`Seed script failed: ${err.message}\n`);
    process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
}

main();
