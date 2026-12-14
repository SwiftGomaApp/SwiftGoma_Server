const { randomToken, sha256Hex } = require("../../../utils/crypto");
const actionTokenModel = require("../models/actionToken.model");

const ACTION_TOKEN_PURPOSES = Object.freeze({
  NOT_ME: "not_me",
  SUPPORT_INVITE: "support_invite",
});

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes in base64url

/**
 * Creates a single-use link token. Only its SHA-256 is stored.
 * @returns {Promise<string>} the raw token, to put in the link
 */
async function issue({ userId, purpose, ttlMs, metadata }) {
  const token = randomToken(32);
  await actionTokenModel.create({
    userId,
    purpose,
    tokenHash: sha256Hex(token),
    metadata,
    expiresAt: new Date(Date.now() + ttlMs),
  });
  return token;
}

/**
 * Uses a token once.
 * @returns {Promise<object|null>} the token record, or null if unknown, wrong purpose, used or expired
 */
async function consume({ token, purpose }) {
  if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) return null;

  const record = await actionTokenModel.findByHash(sha256Hex(token));
  if (
    !record ||
    record.purpose !== purpose ||
    record.usedAt ||
    record.expiresAt <= new Date()
  ) {
    return null;
  }

  const { count } = await actionTokenModel.markUsed(record.id);
  return count === 1 ? record : null;
}

module.exports = { ACTION_TOKEN_PURPOSES, issue, consume };
