import { connectDb, disconnectDb } from './config/db.js';
import { env } from './config/env.js';
import { app } from './app.js';

let server;

async function startServer() {
  try {
    await connectDb();
    server = app.listen(env.PORT, () => {
      process.stdout.write(`Costline server listening on port ${env.PORT} (${env.NODE_ENV})\n`);
    });
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
  }
}

async function shutdown(signal) {
  process.stdout.write(`Received ${signal}, shutting down...\n`);
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDb();
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Shutdown error: ${err?.message || err}\n`);
    process.exit(1);
  }
}

process.on('unhandledRejection', (err) => {
  process.stderr.write(`Unhandled promise rejection: ${err?.stack || err}\n`);
  process.exit(1);
});

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
