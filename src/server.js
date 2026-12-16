import pino from 'pino';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db.js';
import { runMigrations } from './migrate.js';

const config = loadConfig();
const logger = pino({ level: config.logLevel });

if (!config.databaseUrl) {
  logger.fatal('DATABASE_URL is required');
  process.exit(1);
}

const pool = createPool(config.databaseUrl);
pool.on('error', (err) => logger.error({ err }, 'idle database client error'));

if (config.migrateOnStart) {
  await runMigrations(pool, logger);
}

const app = createApp({ pool, logger, config });
const server = app.listen(config.port, () => {
  logger.info({ port: config.port, version: config.version, commit: config.commit }, 'server listening');
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down');
  setTimeout(() => process.exit(1), 10000).unref();
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  server.closeIdleConnections();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
