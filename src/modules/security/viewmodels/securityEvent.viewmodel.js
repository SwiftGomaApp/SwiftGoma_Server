const logger = require("../../../utils/logger");
const securityEventModel = require("../models/securityEvent.model");

const SECURITY_EVENTS = Object.freeze({
  ACCOUNT_REGISTERED: "account_registered",
  EMAIL_VERIFIED: "email_verified",
  EMAIL_CODE_FAILED: "email_code_failed",
  LOGIN_SUCCEEDED: "login_succeeded",
  NEW_DEVICE: "new_device",
  DEVICE_LIMIT_SIGN_OUT: "device_limit_sign_out",
  TOKEN_REUSE_DETECTED: "token_reuse_detected",
  LOGOUT: "logout",
  SESSION_REVOKED: "session_revoked",
  OTHER_SESSIONS_REVOKED: "other_sessions_revoked",
  ALL_SESSIONS_REVOKED: "all_sessions_revoked",
  DEVICE_RENAMED: "device_renamed",
  DEVICE_REMOVED: "device_removed",
  ACCOUNT_LOCKED: "account_locked",
  PASSWORD_LOGIN_FAILED: "password_login_failed",
  PASSWORD_LOGIN_LOCKED: "password_login_locked",
  PASSWORD_CHANGED: "password_changed",
  PASSWORD_RESET: "password_reset",
});

async function record({
  type,
  userId = null,
  deviceId = null,
  context = {},
  metadata,
} = {}) {
  try {
    await securityEventModel.create({
      type,
      userId,
      deviceId,
      ipAddress: context.ip ?? null,
      userAgent: context.userAgent ?? null,
      metadata,
    });
  } catch (err) {
    logger.error({ err, type }, "Failed to record security event");
  }
}

module.exports = { SECURITY_EVENTS, record };
