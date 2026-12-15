const { createError } = require("../../../errors");
const { sha256Hex } = require("../../../utils/crypto");
const passwordLockoutModel = require("../models/passwordLockout.model");

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

const LOCKOUT = Object.freeze({
  maxFailures: 5,
  baseLockMs: 15 * MINUTE_MS,
  maxLockMs: 24 * HOUR_MS,
  memoryMs: 24 * HOUR_MS,
});

function accountSubject(email) {
  return sha256Hex(`account:${email}`);
}

function deviceSubject(deviceId) {
  return sha256Hex(`device:${deviceId}`);
}

function lockedError(lockMs) {
  return createError("PASSWORD_LOGIN_LOCKED", {
    details: { retryAfterSeconds: Math.ceil(lockMs / 1000) },
  });
}

async function beginAttempt({ email, deviceId }) {
  let lockMs = 0;
  for (const subject of [deviceSubject(deviceId), accountSubject(email)]) {
    const attempt = await passwordLockoutModel.beginAttempt(subject, LOCKOUT);
    if (!attempt.allowed) throw lockedError(attempt.lockMs);
    lockMs = Math.max(lockMs, attempt.lockMs);
  }
  return { lockMs };
}

async function clear({ email, deviceId }) {
  await passwordLockoutModel.clear(accountSubject(email));
  if (deviceId) await passwordLockoutModel.clear(deviceSubject(deviceId));
}

module.exports = { LOCKOUT, lockedError, beginAttempt, clear };
