const { createClient } = require("redis");
const env = require("./env");
const logger = require("../utils/logger");

const redis = createClient({
  url: env.redis.url,
  disableOfflineQueue: true,
  socket: {
    connectTimeout: 5000,
    reconnectStrategy(retries) {
      return Math.min(2 ** retries * 100, 5000);
    },
  },
});

let lastErrorLogAt = 0;
redis.on("error", (err) => {
  const now = Date.now();
  if (now - lastErrorLogAt > 30000) {
    lastErrorLogAt = now;
    logger.error({ err }, "Redis error");
  }
});
redis.on("ready", () => logger.info("Redis ready"));
redis.on("reconnecting", () => logger.warn("Redis reconnecting"));

async function connectRedis() {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          new Error(
            `Redis not reachable after ${env.redis.connectTimeoutMs} ms`,
          ),
        ),
      env.redis.connectTimeoutMs,
    );
  });

  try {
    await Promise.race([redis.connect(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function closeRedis() {
  if (redis.isOpen) {
    await redis.close();
  }
}

async function pingRedis() {
  if (!redis.isReady) return false;
  try {
    return (await redis.ping()) === "PONG";
  } catch {
    return false;
  }
}

function redisKey(...parts) {
  return `${env.redis.keyPrefix}${parts.join(":")}`;
}

module.exports = { redis, connectRedis, closeRedis, pingRedis, redisKey };
