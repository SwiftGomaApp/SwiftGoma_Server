const env = require("../../../config/env");
const logger = require("../../../utils/logger");
const emailService = require("../../../services/email/email.service");
const actionTokenViewModel = require("../../security/viewmodels/actionToken.viewmodel");

const { ACTION_TOKEN_PURPOSES } = actionTokenViewModel;

const NOT_ME_VALID_DAYS = 7;
const NOT_ME_TTL_MS = NOT_ME_VALID_DAYS * 24 * 60 * 60 * 1000;

function buildNotMeUrl(token) {
  const base = env.auth.notMeUrl || `${env.brand.websiteUrl}/security/not-me`;
  return `${base}#token=${token}`;
}

async function sendNewDeviceAlert({ user, device, context = {} }) {
  try {
    const token = await actionTokenViewModel.issue({
      userId: user.id,
      purpose: ACTION_TOKEN_PURPOSES.NOT_ME,
      ttlMs: NOT_ME_TTL_MS,
      metadata: { deviceId: device.id },
    });

    await emailService.queueEmail({
      to: user.email,
      template: "newDeviceAlert",
      data: {
        name: user.name,
        deviceName: device.name,
        platform: device.platform,
        app: device.app,
        ip: context.ip ?? null,
        occurredAt: new Date().toISOString(),
        notMeUrl: buildNotMeUrl(token),
        validDays: NOT_ME_VALID_DAYS,
      },
    });
  } catch (err) {
    logger.error({ err, userId: user.id }, "Failed to send new-device alert");
  }
}

async function sendPasswordChangedNotice({ user }) {
  try {
    const token = await actionTokenViewModel.issue({
      userId: user.id,
      purpose: ACTION_TOKEN_PURPOSES.NOT_ME,
      ttlMs: NOT_ME_TTL_MS,
    });

    await emailService.queueEmail({
      to: user.email,
      template: "passwordChanged",
      data: {
        name: user.name,
        notMeUrl: buildNotMeUrl(token),
        validDays: NOT_ME_VALID_DAYS,
      },
    });
  } catch (err) {
    logger.error(
      { err, userId: user.id },
      "Failed to send password-changed notice",
    );
  }
}

async function sendAccountLockedNotice({ user }) {
  try {
    await emailService.queueEmail({
      to: user.email,
      template: "accountLocked",
      data: { name: user.name, helpUrl: env.brand.helpUrl },
    });
  } catch (err) {
    logger.error(
      { err, userId: user.id },
      "Failed to send account-locked notice",
    );
  }
}

module.exports = {
  NOT_ME_VALID_DAYS,
  buildNotMeUrl,
  sendNewDeviceAlert,
  sendAccountLockedNotice,
  sendPasswordChangedNotice,
};
