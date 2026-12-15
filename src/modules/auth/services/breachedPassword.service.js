const crypto = require("node:crypto");
const env = require("../../../config/env");
const logger = require("../../../utils/logger");

const RANGE_URL = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 2500;

async function isBreached(password) {
  const sha1 = crypto
    .createHash("sha1")
    .update(password)
    .digest("hex")
    .toUpperCase();
  const suffix = sha1.slice(5);

  try {
    const response = await fetch(RANGE_URL + sha1.slice(0, 5), {
      headers: { "Add-Padding": "true", "User-Agent": env.appName },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const body = await response.text();
    return body.split(/\r?\n/).some((line) => {
      const [lineSuffix, count] = line.split(":");
      return lineSuffix === suffix && Number(count) > 0;
    });
  } catch (err) {
    logger.warn({ err }, "Breached-password check unavailable, skipped");
    return false;
  }
}

module.exports = { isBreached };
