const env = require("../../../config/env");
const { createError } = require("../../../errors");
const tokenService = require("../services/token.service");
const sessionModel = require("../models/session.model");
const deviceViewModel = require("../../devices/viewmodels/device.viewmodel");
const userViewModel = require("../../users/viewmodels/user.viewmodel");
const securityEventViewModel = require("../../security/viewmodels/securityEvent.viewmodel");

const { SECURITY_EVENTS } = securityEventViewModel;

const MAX_DEVICES = 5;

const REUSE_GRACE_MS = 10 * 1000;

const REVOKE_REASONS = Object.freeze({
  LOGOUT: "logout",
  REPLACED: "replaced",
  DEVICE_LIMIT: "device_limit",
  TOKEN_REUSE: "token_reuse",
  ACCOUNT_INACTIVE: "account_inactive",
  USER_REVOKED: "user_revoked",
  SIGNED_OUT_OTHERS: "signed_out_others",
  SIGNED_OUT_ALL: "signed_out_all",
  SECURITY_LOCK: "security_lock",
  PASSWORD_CHANGED: "password_changed",
  PASSWORD_RESET: "password_reset",
});

function refreshExpiry() {
  return new Date(
    Date.now() + env.auth.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  );
}

async function issueTokens({ user, sessionId, refreshTokenExpiresAt, secret }) {
  const access = await tokenService.signAccessToken({
    userId: user.id,
    sessionId,
    role: user.role,
  });
  return {
    user,
    sessionId,
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt,
    refreshToken: tokenService.buildRefreshToken(sessionId, secret),
    refreshTokenExpiresAt,
  };
}

async function enforceDeviceLimit({ userId, currentDeviceId, context }) {
  const active = await sessionModel.findActiveWithDevice(userId);
  const others = new Map();
  for (const session of active) {
    if (session.deviceId !== currentDeviceId) {
      others.set(session.deviceId, session.device.lastSeenAt.getTime());
    }
  }

  const overflow = others.size - (MAX_DEVICES - 1);
  if (overflow <= 0) return;

  const leastRecent = [...others.entries()]
    .sort((a, b) => a[1] - b[1])
    .slice(0, overflow)
    .map(([deviceId]) => deviceId);

  await sessionModel.revokeByDevices(leastRecent, REVOKE_REASONS.DEVICE_LIMIT);
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.DEVICE_LIMIT_SIGN_OUT,
    userId,
    context,
    metadata: { deviceIds: leastRecent },
  });
}

async function createSession({
  user,
  device,
  app,
  clientType,
  authMethod,
  context = {},
}) {
  const { device: savedDevice, isNew } = await deviceViewModel.registerDevice({
    userId: user.id,
    device,
    app,
    context,
  });

  await sessionModel.revokeByDevices([savedDevice.id], REVOKE_REASONS.REPLACED);
  await enforceDeviceLimit({
    userId: user.id,
    currentDeviceId: savedDevice.id,
    context,
  });

  const secret = tokenService.generateSecret();
  const session = await sessionModel.create({
    userId: user.id,
    deviceId: savedDevice.id,
    clientType,
    refreshTokenHash: tokenService.hashSecret(secret),
    authMethod,
    authenticatedAt: new Date(),
    lastIp: context.ip ?? null,
    userAgent: context.userAgent ?? null,
    expiresAt: refreshExpiry(),
  });

  if (isNew) {
    await securityEventViewModel.record({
      type: SECURITY_EVENTS.NEW_DEVICE,
      userId: user.id,
      deviceId: savedDevice.id,
      context,
      metadata: { name: savedDevice.name, platform: savedDevice.platform },
    });
  }
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.LOGIN_SUCCEEDED,
    userId: user.id,
    deviceId: savedDevice.id,
    context,
    metadata: { authMethod },
  });

  const tokens = await issueTokens({
    user,
    sessionId: session.id,
    refreshTokenExpiresAt: session.expiresAt,
    secret,
  });
  return { ...tokens, device: savedDevice, isNewDevice: isNew };
}

async function refreshSession({ refreshToken, context = {} }) {
  const parsed = tokenService.parseRefreshToken(refreshToken);
  if (!parsed) throw createError("INVALID_REFRESH_TOKEN");

  const session = await sessionModel.findById(parsed.sessionId);
  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    throw createError("INVALID_REFRESH_TOKEN");
  }

  if (!tokenService.secretMatches(parsed.secret, session.refreshTokenHash)) {
    const justRotated =
      session.rotatedAt &&
      Date.now() - session.rotatedAt.getTime() < REUSE_GRACE_MS;
    if (!justRotated) {
      await sessionModel.revoke(session.id, REVOKE_REASONS.TOKEN_REUSE);
      await securityEventViewModel.record({
        type: SECURITY_EVENTS.TOKEN_REUSE_DETECTED,
        userId: session.userId,
        deviceId: session.deviceId,
        context,
      });
    }
    throw createError("INVALID_REFRESH_TOKEN");
  }

  const user = await userViewModel.getById(session.userId);
  if (!userViewModel.canUseSession(user)) {
    await sessionModel.revoke(session.id, REVOKE_REASONS.ACCOUNT_INACTIVE);
    throw createError("INVALID_REFRESH_TOKEN");
  }

  const secret = tokenService.generateSecret();
  const expiresAt = refreshExpiry();
  const { count } = await sessionModel.rotate({
    id: session.id,
    currentHash: session.refreshTokenHash,
    newHash: tokenService.hashSecret(secret),
    expiresAt,
    ip: context.ip,
  });
  if (count !== 1) throw createError("INVALID_REFRESH_TOKEN");

  await deviceViewModel.touch(session.deviceId, context);

  return issueTokens({
    user,
    sessionId: session.id,
    refreshTokenExpiresAt: expiresAt,
    secret,
  });
}

async function authenticateAccessToken(token) {
  const claims = await tokenService.verifyAccessToken(token);

  const session = await sessionModel.findById(claims.sessionId);
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    session.userId !== claims.userId
  ) {
    throw createError("UNAUTHENTICATED");
  }

  const user = await userViewModel.getById(claims.userId);
  if (!userViewModel.canUseSession(user)) throw createError("UNAUTHENTICATED");

  return {
    userId: user.id,
    sessionId: session.id,
    deviceId: session.deviceId,
    role: user.role,
    status: user.status,
    authenticatedAt: session.authenticatedAt,
  };
}

async function revokeSession({
  sessionId,
  userId,
  reason = REVOKE_REASONS.LOGOUT,
  context = {},
}) {
  await sessionModel.revoke(sessionId, reason);
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.LOGOUT,
    userId,
    context,
    metadata: { sessionId, reason },
  });
}

function listSessions({ userId }) {
  return sessionModel.findActiveByUser(userId);
}

async function revokeUserSession({
  userId,
  sessionId,
  currentSessionId,
  context = {},
}) {
  const session = await sessionModel.findById(sessionId);
  if (!session || session.userId !== userId || session.revokedAt) {
    throw createError("NOT_FOUND");
  }

  await sessionModel.revoke(sessionId, REVOKE_REASONS.USER_REVOKED);
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.SESSION_REVOKED,
    userId,
    deviceId: session.deviceId,
    context,
    metadata: { sessionId },
  });
  return { current: sessionId === currentSessionId };
}

async function revokeOtherSessions({
  userId,
  currentSessionId,
  reason = REVOKE_REASONS.SIGNED_OUT_OTHERS,
  context = {},
}) {
  const { count } = await sessionModel.revokeAllForUser(userId, reason, {
    exceptId: currentSessionId,
  });
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.OTHER_SESSIONS_REVOKED,
    userId,
    context,
    metadata: { count },
  });
  return count;
}

async function revokeAllSessions({
  userId,
  reason = REVOKE_REASONS.SIGNED_OUT_ALL,
  context = {},
}) {
  const { count } = await sessionModel.revokeAllForUser(userId, reason);
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.ALL_SESSIONS_REVOKED,
    userId,
    context,
    metadata: { count, reason },
  });
  return count;
}

module.exports = {
  MAX_DEVICES,
  REVOKE_REASONS,
  createSession,
  refreshSession,
  authenticateAccessToken,
  revokeSession,
  listSessions,
  revokeUserSession,
  revokeOtherSessions,
  revokeAllSessions,
};
