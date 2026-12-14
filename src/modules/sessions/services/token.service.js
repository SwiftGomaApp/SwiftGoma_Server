const { SignJWT, jwtVerify } = require("jose");
const env = require("../../../config/env");
const { createError } = require("../../../errors");
const {
  randomToken,
  sha256Hex,
  safeEqualHex,
} = require("../../../utils/crypto");

const ALGORITHM = "HS256";
const MIN_SECRET_BYTES = 32;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECRET_PATTERN = /^[A-Za-z0-9_-]{43}$/;

let accessKey = null;

function assertConfigured() {
  const secrets = [
    ["AUTH_ACCESS_TOKEN_SECRET", env.auth.accessTokenSecret],
    ["AUTH_CODE_PEPPER", env.auth.codePepper],
  ];

  for (const [name, value] of secrets) {
    if (Buffer.byteLength(value || "") < MIN_SECRET_BYTES) {
      throw new Error(
        `${name} must be set (at least ${MIN_SECRET_BYTES} bytes)`,
      );
    }
  }
}

function getAccessKey() {
  if (!accessKey) {
    assertConfigured();
    accessKey = new TextEncoder().encode(env.auth.accessTokenSecret);
  }
  return accessKey;
}

async function signAccessToken({ userId, sessionId, role }) {
  const expiresAt = new Date(
    Date.now() + env.auth.accessTokenTtlSeconds * 1000,
  );
  const token = await new SignJWT({ sid: sessionId, role })
    .setProtectedHeader({ alg: ALGORITHM, typ: "JWT" })
    .setIssuer(env.auth.issuer)
    .setAudience(env.auth.audience)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(getAccessKey());
  return { token, expiresAt };
}

async function verifyAccessToken(token) {
  try {
    const { payload } = await jwtVerify(token, getAccessKey(), {
      algorithms: [ALGORITHM],
      issuer: env.auth.issuer,
      audience: env.auth.audience,
    });
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
      throw new Error("Missing claims");
    }
    return { userId: payload.sub, sessionId: payload.sid, role: payload.role };
  } catch (err) {
    if (err?.code === "ERR_JWT_EXPIRED")
      throw createError("ACCESS_TOKEN_EXPIRED");
    throw createError("UNAUTHENTICATED");
  }
}

function generateSecret() {
  return randomToken(32);
}

function hashSecret(secret) {
  return sha256Hex(secret);
}

function secretMatches(secret, storedHash) {
  return safeEqualHex(hashSecret(secret), storedHash);
}

function buildRefreshToken(sessionId, secret) {
  return `${sessionId}.${secret}`;
}

function parseRefreshToken(token) {
  if (typeof token !== "string" || token.length > 200) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [sessionId, secret] = parts;
  if (!UUID_PATTERN.test(sessionId) || !SECRET_PATTERN.test(secret))
    return null;
  return { sessionId, secret };
}

module.exports = {
  assertConfigured,
  signAccessToken,
  verifyAccessToken,
  generateSecret,
  hashSecret,
  secretMatches,
  buildRefreshToken,
  parseRefreshToken,
};
