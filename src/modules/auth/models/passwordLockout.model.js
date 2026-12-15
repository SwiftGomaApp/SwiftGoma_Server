const { redis, redisKey } = require("../../../config/redis");

const BEGIN_ATTEMPT = `
local remaining = redis.call("PTTL", KEYS[2])
if remaining > 0 then return {0, remaining} end

local failures = redis.call("INCR", KEYS[1])
if failures == 1 then redis.call("PEXPIRE", KEYS[1], ARGV[4]) end
if failures < tonumber(ARGV[1]) then return {1, 0} end

local level = redis.call("INCR", KEYS[3])
local lockMs = math.min(tonumber(ARGV[2]) * 2 ^ (level - 1), tonumber(ARGV[3]))
redis.call("SET", KEYS[2], "1", "PX", string.format("%d", lockMs))
redis.call("PEXPIRE", KEYS[3], string.format("%d", lockMs + tonumber(ARGV[4])))
redis.call("DEL", KEYS[1])
return {1, lockMs}
`;

function keysFor(subject) {
  return ["failures", "lock", "level"].map((name) =>
    redisKey("auth", "password", name, subject),
  );
}

async function beginAttempt(
  subject,
  { maxFailures, baseLockMs, maxLockMs, memoryMs },
) {
  const [allowed, lockMs] = await redis.sendCommand([
    "EVAL",
    BEGIN_ATTEMPT,
    "3",
    ...keysFor(subject),
    String(maxFailures),
    String(baseLockMs),
    String(maxLockMs),
    String(memoryMs),
  ]);
  return { allowed: Number(allowed) === 1, lockMs: Number(lockMs) };
}

async function clear(subject) {
  await redis.sendCommand(["DEL", ...keysFor(subject)]);
}

module.exports = { beginAttempt, clear };
