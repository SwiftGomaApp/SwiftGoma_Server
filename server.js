const Sentry = require("@sentry/node");
const env = require("./src/config/env");
const logger = require("./src/utils/logger");
const { connectRedis, closeRedis } = require("./src/config/redis");
const { connectDatabase, closeDatabase } = require("./src/config/database");
const { closeQueueConnections } = require("./src/config/queue");
const { closeQueues } = require("./src/queues");
const tokenService = require("./src/modules/sessions/services/token.service");

let server;
let isShuttingDown = false;

async function start() {
  tokenService.assertConfigured();
  await Promise.all([connectRedis(), connectDatabase()]);

  const app = require("./src/app");

  server = app.listen(env.port, (error) => {
    if (error) {
      logger.fatal({ err: error }, "Failed to start server");
      process.exit(1);
    }
    logger.info({ port: env.port }, "SwiftGoma server started");
  });
}

async function closeDependencies() {
  const steps = [
    ["queues", closeQueues],
    ["queue connections", closeQueueConnections],
    ["redis", closeRedis],
    ["database", closeDatabase],
  ];
  for (const [name, close] of steps) {
    try {
      await close();
    } catch (err) {
      logger.error({ err }, `Error while closing ${name}`);
    }
  }
  await Sentry.close(2000);
}

function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info({ signal }, "Shutdown started");

  const forceExit = setTimeout(() => {
    logger.error("Shutdown timed out, forcing exit");
    process.exit(1);
  }, env.shutdownTimeoutMs);
  forceExit.unref();

  if (!server) {
    closeDependencies().finally(() => process.exit(0));
    return;
  }

  server.close(async (closeError) => {
    if (closeError) {
      logger.error({ err: closeError }, "Error while closing HTTP server");
    }
    await closeDependencies();
    logger.info("Shutdown complete");
    process.exit(closeError ? 1 : 0);
  });

  server.closeIdleConnections();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

start().catch(async (err) => {
  logger.fatal({ err }, "Startup failed");
  await closeDependencies();
  process.exit(1);
});
