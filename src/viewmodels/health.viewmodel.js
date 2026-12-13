const env = require("../config/env");
const { pingRedis } = require("../config/redis");

async function getStatus() {
  const redisUp = await pingRedis();

  return {
    status: redisUp ? "ok" : "degraded",
    environment: env.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date(),
    dependencies: {
      redis: redisUp ? "up" : "down",
    },
  };
}

module.exports = { getStatus };
