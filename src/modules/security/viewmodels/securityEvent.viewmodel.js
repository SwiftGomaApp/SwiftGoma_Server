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
