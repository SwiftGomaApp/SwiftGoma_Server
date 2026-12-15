const env = require("../../../config/env");
const { createError } = require("../../../errors");
const {
  randomDigits,
  sha256Hex,
  hmacSha256Hex,
  safeEqualHex,
} = require("../../../utils/crypto");
const emailService = require("../../../services/email/email.service");
const emailCodeModel = require("../models/emailCode.model");
const codeRateLimitModel = require("../models/codeRateLimit.model");

const CODE_PURPOSES = Object.freeze({
  VERIFY_EMAIL: "verify_email",
  LOGIN: "login",
  PASSWORD_RESET: "password_reset",
});

const TEMPLATE_BY_PURPOSE = Object.freeze({
  [CODE_PURPOSES.VERIFY_EMAIL]: "verifyEmail",
  [CODE_PURPOSES.LOGIN]: "loginCode",
  [CODE_PURPOSES.PASSWORD_RESET]: "passwordReset",
});

const CODE_LENGTH = 6;
const CODE_TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const MAX_SENDS_PER_HOUR = 5;

function hashCode({ userId, purpose, code }) {
  return hmacSha256Hex(env.auth.codePepper, `${purpose}:${userId}:${code}`);
}

async function assertCanSend(email) {
  const count = await codeRateLimitModel.incrementSends(
    sha256Hex(email),
    60 * 60,
  );
  if (count > MAX_SENDS_PER_HOUR) throw createError("EMAIL_CODE_LIMIT");
}

async function issueCode({ user, purpose, email = user.email, context = {} }) {
  await emailCodeModel.invalidateActive({ userId: user.id, purpose });

  const code = randomDigits(CODE_LENGTH);
  await emailCodeModel.create({
    userId: user.id,
    purpose,
    email,
    codeHash: hashCode({ userId: user.id, purpose, code }),
    expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000),
    ipAddress: context.ip ?? null,
  });

  await emailService.queueEmail({
    to: email,
    template: TEMPLATE_BY_PURPOSE[purpose],
    data: { name: user.name, code, expiresInMinutes: CODE_TTL_MINUTES },
  });
}

async function verifyCode({ user, purpose, code }) {
  const record = await emailCodeModel.findLatestActive({
    userId: user.id,
    purpose,
  });
  if (!record) return false;

  if (record.attempts >= MAX_ATTEMPTS) {
    await emailCodeModel.consume(record.id);
    return false;
  }

  const matches = safeEqualHex(
    hashCode({ userId: user.id, purpose, code }),
    record.codeHash,
  );
  if (!matches) {
    const updated = await emailCodeModel.incrementAttempts(record.id);
    if (updated.attempts >= MAX_ATTEMPTS)
      await emailCodeModel.consume(record.id);
    return false;
  }

  const { count } = await emailCodeModel.consume(record.id);
  return count === 1;
}

module.exports = {
  CODE_PURPOSES,
  CODE_TTL_MINUTES,
  MAX_ATTEMPTS,
  hashCode,
  assertCanSend,
  issueCode,
  verifyCode,
};
