const { redis, redisKey } = require("../config/redis");

const HEARTBEAT_KEY = redisKey("worker", "heartbeat");
const HEARTBEAT_TTL_SECONDS = 90;

async function saveHeartbeat(timestamp) {
  await redis.sendCommand([
    "SET",
    HEARTBEAT_KEY,
    String(timestamp),
    "EX",
    String(HEARTBEAT_TTL_SECONDS),
  ]);
}

async function getHeartbeat() {
  const value = await redis.sendCommand(["GET", HEARTBEAT_KEY]);
  return value ? Number(value) : null;
}

module.exports = { saveHeartbeat, getHeartbeat };
