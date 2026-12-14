const { redis, redisKey } = require("../../../config/redis");

/**
 * Counts code emails sent to one address in a fixed window.
 * @param {string} emailHash sha256 of the address (no emails in Redis keys)
 * @returns {Promise<number>} count including this send
 */
async function incrementSends(emailHash, windowSeconds) {
  const key = redisKey("auth", "code-sends", emailHash);
  const count = Number(await redis.sendCommand(["INCR", key]));
  if (count === 1) {
    await redis.sendCommand(["EXPIRE", key, String(windowSeconds)]);
  }
  return count;
}

module.exports = { incrementSends };
