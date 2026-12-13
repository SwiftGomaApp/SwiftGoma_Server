const Sentry = require("@sentry/node");
const app = require("./src/app");
const env = require("./src/config/env");
const logger = require("./src/utils/logger");

const server = app.listen(env.port, (error) => {
  if (error) {
    logger.fatal({ err: error }, "Failed to start server");
    process.exit(1);
  }
  logger.info({ port: env.port }, "SwiftGoma server started");
});

let isShuttingDown = false;

function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info({ signal }, "Shutdown started");

  const forceExit = setTimeout(() => {
    logger.error("Shutdown timed out, forcing exit");
    process.exit(1);
  }, env.shutdownTimeoutMs);
  forceExit.unref();

  server.close(async (closeError) => {
    if (closeError) {
      logger.error({ err: closeError }, "Error while closing HTTP server");
    }
    await Sentry.close(2000); 
    logger.info("Shutdown complete");
    process.exit(closeError ? 1 : 0);
  });

  server.closeIdleConnections();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
