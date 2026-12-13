const env = require("../config/env");
const redisConfig = require("../config/redis");
const databaseConfig = require("../config/database");
const systemViewModel = require("./system.viewmodel");

async function getStatus() {
  const [redisUp, databaseUp] = await Promise.all([
    redisConfig.pingRedis(),
    databaseConfig.pingDatabase(),
  ]);
  const worker = redisUp ? await systemViewModel.getWorkerStatus() : "unknown";

  return {
    status: redisUp && databaseUp ? "ok" : "degraded",
    environment: env.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date(),
    dependencies: {
      database: databaseUp ? "up" : "down",
      redis: redisUp ? "up" : "down",
      worker,
    },
  };
}

module.exports = { getStatus };
