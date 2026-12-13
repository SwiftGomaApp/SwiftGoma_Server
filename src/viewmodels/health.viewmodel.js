const env = require("../config/env");

const redisConfig = require("../config/redis");
const systemViewModel = require("./system.viewmodel");

async function getStatus() {
  const redisUp = await redisConfig.pingRedis();
  const worker = redisUp ? await systemViewModel.getWorkerStatus() : "unknown";

  return {
    status: redisUp ? "ok" : "degraded",
    environment: env.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date(),
    dependencies: {
      redis: redisUp ? "up" : "down",
      worker,
    },
  };
}

module.exports = { getStatus };
