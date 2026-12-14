const Sentry = require("@sentry/node");
const env = require("./src/config/env");
const logger = require("./src/utils/logger");
const { connectRedis, closeRedis } = require("./src/config/redis");
const { closeQueueConnections } = require("./src/config/queue");
const { registerSchedules, closeQueues } = require("./src/queues");
const { startWorkers, closeWorkers } = require("./src/workers");
const emailTransport = require("./src/services/email/email.transport");
const systemViewModel = require("./src/viewmodels/system.viewmodel");

let isShuttingDown = false;

async function checkEmailTransport() {
  try {
    await emailTransport.verifyTransport();
    logger.info({ transport: env.email.transport }, "Email transport ready");
  } catch (err) {
    logger.error(
      { err },
      "Email transport check failed (emails will fail until fixed)",
    );
    Sentry.captureException(err, { tags: { component: "email" } });
  }
}

async function start() {
  Sentry.setTag("process", "worker");

  await connectRedis();
  await checkEmailTransport();

  startWorkers();
  await registerSchedules();

  await systemViewModel.recordWorkerHeartbeat();

  logger.info("SwiftGoma worker started");
}

async function closeDependencies() {
  const steps = [
    ["queues", closeQueues],
    ["queue connections", closeQueueConnections],
    ["redis", closeRedis],
    ["email transport", emailTransport.closeTransport],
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

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info({ signal }, "Worker shutdown started");

  const forceExit = setTimeout(() => {
    logger.error(
      "Worker shutdown timed out, forcing exit (active jobs will be retried as stalled)",
    );
    process.exit(1);
  }, env.queue.workerShutdownTimeoutMs);
  forceExit.unref();

  try {
    await closeWorkers();
  } catch (err) {
    logger.error({ err }, "Error while closing workers");
  }
  await closeDependencies();
  logger.info("Worker shutdown complete");
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

start().catch(async (err) => {
  logger.fatal({ err }, "Worker startup failed");
  await closeDependencies();
  process.exit(1);
});
