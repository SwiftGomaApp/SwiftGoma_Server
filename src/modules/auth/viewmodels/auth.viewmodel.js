const {
  CLIENT_APPS,
  USER_ROLES,
  USER_STATUSES,
  LEGAL_VERSIONS,
} = require("../../../config/constants");
const { createError } = require("../../../errors");
const userViewModel = require("../../users/viewmodels/user.viewmodel");
const sessionViewModel = require("../../sessions/viewmodels/session.viewmodel");
const securityEventViewModel = require("../../security/viewmodels/securityEvent.viewmodel");
const emailCodeViewModel = require("./emailCode.viewmodel");
const loginAlertViewModel = require("./loginAlert.viewmodel");
const passwordViewModel = require("./password.viewmodel");
const passwordLockoutViewModel = require("./passwordLockout.viewmodel");
const actionTokenViewModel = require("../../security/viewmodels/actionToken.viewmodel");

const { SECURITY_EVENTS } = securityEventViewModel;
const { CODE_PURPOSES } = emailCodeViewModel;

const MIN_AGE = 18;
const MAX_AGE = 120;

const SIGNUP_ROLE_BY_APP = Object.freeze({
  [CLIENT_APPS.BUYER]: USER_ROLES.BUYER,
  [CLIENT_APPS.SELLER]: USER_ROLES.SELLER,
});

const LOGIN_ROLES_BY_APP = Object.freeze({
  [CLIENT_APPS.BUYER]: [USER_ROLES.BUYER],
  [CLIENT_APPS.SELLER]: [USER_ROLES.SELLER],
  [CLIENT_APPS.RIDER]: [USER_ROLES.RIDER],
});

function yearsBetween(dateOfBirth, now) {
  let age = now.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const birthdayPassed =
    now.getUTCMonth() > dateOfBirth.getUTCMonth() ||
    (now.getUTCMonth() === dateOfBirth.getUTCMonth() &&
      now.getUTCDate() >= dateOfBirth.getUTCDate());
  if (!birthdayPassed) age -= 1;
  return age;
}

function checkDateOfBirth(value, now = new Date()) {
  const dateOfBirth = new Date(`${value}T00:00:00.000Z`);
  const age = yearsBetween(dateOfBirth, now);
  if (Number.isNaN(dateOfBirth.getTime()) || age > MAX_AGE) {
    throw createError("VALIDATION_FAILED", {
      details: [
        {
          location: "body",
          field: "dateOfBirth",
          message: "Date de naissance invalide.",
        },
      ],
    });
  }
  if (age < MIN_AGE) throw createError("UNDERAGE");
  return dateOfBirth;
}

function legalConsents(app, context) {
  return ["terms", "privacy"].map((document) => ({
    document,
    version: LEGAL_VERSIONS[document],
    app,
    ipAddress: context.ip ?? null,
  }));
}

function assertCanLogIn(user, app) {
  if (user.status === USER_STATUSES.SUSPENDED) {
    throw createError("ACCOUNT_SUSPENDED", {
      details: { reason: user.statusReason },
    });
  }
  if (user.status === USER_STATUSES.BANNED) {
    throw createError("ACCOUNT_BANNED", {
      details: { reason: user.statusReason },
    });
  }
  if (!(LOGIN_ROLES_BY_APP[app] || []).includes(user.role)) {
    throw createError("ACCOUNT_APP_MISMATCH");
  }
}

async function recordFailedCode(user, purpose, context) {
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.EMAIL_CODE_FAILED,
    userId: user?.id ?? null,
    context,
    metadata: { purpose },
  });
}

async function register({ name, email, dateOfBirth, app, context = {} }) {
  const role = SIGNUP_ROLE_BY_APP[app];
  if (!role) throw createError("SIGNUP_NOT_ALLOWED");
  const birthDate = checkDateOfBirth(dateOfBirth);

  const normalizedEmail = userViewModel.normalizeEmail(email);
  await emailCodeViewModel.assertCanSend(normalizedEmail);

  const existing = await userViewModel.findByEmail(normalizedEmail);
  if (existing) {
    if (!existing.emailVerifiedAt && !existing.deletedAt) {
      await emailCodeViewModel.issueCode({
        user: existing,
        purpose: CODE_PURPOSES.VERIFY_EMAIL,
        context,
      });
    }
    return;
  }

  let user;
  try {
    user = await userViewModel.createPendingUser({
      name,
      email: normalizedEmail,
      dateOfBirth: birthDate,
      role,
      app,
      consents: legalConsents(app, context),
    });
  } catch (err) {
    if (err?.code === "P2002") return;
    throw err;
  }

  await securityEventViewModel.record({
    type: SECURITY_EVENTS.ACCOUNT_REGISTERED,
    userId: user.id,
    context,
    metadata: { app },
  });
  await emailCodeViewModel.issueCode({
    user,
    purpose: CODE_PURPOSES.VERIFY_EMAIL,
    context,
  });
}

async function resendVerificationCode({ email, context = {} }) {
  const normalizedEmail = userViewModel.normalizeEmail(email);
  await emailCodeViewModel.assertCanSend(normalizedEmail);

  const user = await userViewModel.findByEmail(normalizedEmail);
  if (user && !user.emailVerifiedAt && !user.deletedAt) {
    await emailCodeViewModel.issueCode({
      user,
      purpose: CODE_PURPOSES.VERIFY_EMAIL,
      context,
    });
  }
}

async function verifyEmail({
  email,
  code,
  app,
  device,
  clientType,
  context = {},
}) {
  const user = await userViewModel.findByEmail(email);
  if (!user || user.emailVerifiedAt || user.deletedAt)
    throw createError("INVALID_CODE");

  const valid = await emailCodeViewModel.verifyCode({
    user,
    purpose: CODE_PURPOSES.VERIFY_EMAIL,
    code,
  });
  if (!valid) {
    await recordFailedCode(user, CODE_PURPOSES.VERIFY_EMAIL, context);
    throw createError("INVALID_CODE");
  }

  const verified = await userViewModel.markEmailVerified(user);
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.EMAIL_VERIFIED,
    userId: verified.id,
    context,
  });

  assertCanLogIn(verified, app);
  await userViewModel.recordLogin(verified.id);
  return sessionViewModel.createSession({
    user: verified,
    device,
    app,
    clientType,
    authMethod: "email_code",
    context,
  });
}

async function requestLoginCode({ email, context = {} }) {
  const normalizedEmail = userViewModel.normalizeEmail(email);
  await emailCodeViewModel.assertCanSend(normalizedEmail);

  const user = await userViewModel.findByEmail(normalizedEmail);
  if (!userViewModel.canLogInByEmail(user)) return;

  await emailCodeViewModel.issueCode({
    user,
    purpose: CODE_PURPOSES.LOGIN,
    context,
  });
}

async function openSession({
  user,
  app,
  device,
  clientType,
  authMethod,
  context,
}) {
  assertCanLogIn(user, app);
  await userViewModel.recordLogin(user.id);
  const result = await sessionViewModel.createSession({
    user,
    device,
    app,
    clientType,
    authMethod,
    context,
  });

  if (result.isNewDevice) {
    await loginAlertViewModel.sendNewDeviceAlert({
      user,
      device: result.device,
      context,
    });
  }
  return result;
}

async function verifyLoginCode({
  email,
  code,
  app,
  device,
  clientType,
  context = {},
}) {
  const user = await userViewModel.findByEmail(email);
  if (!userViewModel.canLogInByEmail(user)) throw createError("INVALID_CODE");

  const valid = await emailCodeViewModel.verifyCode({
    user,
    purpose: CODE_PURPOSES.LOGIN,
    code,
  });
  if (!valid) {
    await recordFailedCode(user, CODE_PURPOSES.LOGIN, context);
    throw createError("INVALID_CODE");
  }

  return openSession({
    user,
    app,
    device,
    clientType,
    authMethod: "email_code",
    context,
  });
}

async function loginWithPassword({
  email,
  password,
  app,
  device,
  clientType,
  context = {},
}) {
  const normalizedEmail = userViewModel.normalizeEmail(email);
  const { lockMs } = await passwordLockoutViewModel.beginAttempt({
    email: normalizedEmail,
    deviceId: device.id,
  });

  const user = await userViewModel.findByEmail(normalizedEmail);
  const valid = await passwordViewModel.verifyPassword({
    userId: userViewModel.canLogInByEmail(user) ? user.id : null,
    password,
  });

  if (!valid) {
    await securityEventViewModel.record({
      type:
        lockMs > 0
          ? SECURITY_EVENTS.PASSWORD_LOGIN_LOCKED
          : SECURITY_EVENTS.PASSWORD_LOGIN_FAILED,
      userId: user?.id ?? null,
      context,
      metadata: { app },
    });
    if (lockMs > 0) throw passwordLockoutViewModel.lockedError(lockMs);
    throw createError("INVALID_CREDENTIALS");
  }

  await passwordLockoutViewModel.clear({
    email: normalizedEmail,
    deviceId: device.id,
  });
  return openSession({
    user,
    app,
    device,
    clientType,
    authMethod: "password",
    context,
  });
}

async function reportNotMe({ token, context = {} }) {
  const record = await actionTokenViewModel.consume({
    token,
    purpose: actionTokenViewModel.ACTION_TOKEN_PURPOSES.NOT_ME,
  });
  if (!record) throw createError("INVALID_ACTION_TOKEN");

  const user = await userViewModel.getById(record.userId);
  if (!user || user.deletedAt) throw createError("INVALID_ACTION_TOKEN");

  await sessionViewModel.revokeAllSessions({
    userId: user.id,
    reason: sessionViewModel.REVOKE_REASONS.SECURITY_LOCK,
    context,
  });
  const locked = await userViewModel.lockForSecurity(user);

  await securityEventViewModel.record({
    type: SECURITY_EVENTS.ACCOUNT_LOCKED,
    userId: user.id,
    deviceId: record.metadata?.deviceId ?? null,
    context,
    metadata: { source: "not_me" },
  });
  await loginAlertViewModel.sendAccountLockedNotice({ user: locked });
}

module.exports = {
  MIN_AGE,
  checkDateOfBirth,
  register,
  resendVerificationCode,
  verifyEmail,
  requestLoginCode,
  verifyLoginCode,
  loginWithPassword,
  reportNotMe,
};
