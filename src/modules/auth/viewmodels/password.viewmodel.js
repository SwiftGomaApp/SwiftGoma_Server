const { createError } = require("../../../errors");
const userViewModel = require("../../users/viewmodels/user.viewmodel");
const sessionViewModel = require("../../sessions/viewmodels/session.viewmodel");
const securityEventViewModel = require("../../security/viewmodels/securityEvent.viewmodel");
const passwordModel = require("../models/password.model");
const passwordHashService = require("../services/passwordHash.service");
const commonPasswordService = require("../services/commonPassword.service");
const breachedPasswordService = require("../services/breachedPassword.service");
const emailCodeViewModel = require("./emailCode.viewmodel");
const loginAlertViewModel = require("./loginAlert.viewmodel");
const passwordLockoutViewModel = require("./passwordLockout.viewmodel");

const { SECURITY_EVENTS } = securityEventViewModel;
const { REVOKE_REASONS } = sessionViewModel;
const { CODE_PURPOSES } = emailCodeViewModel;

function refusedPassword(message) {
  return createError("VALIDATION_FAILED", {
    details: [{ location: "body", field: "newPassword", message }],
  });
}

async function assertAcceptable({ password, email }) {
  const normalized = password.normalize("NFKC");
  const lower = normalized.toLowerCase();

  if (lower === email || lower === email.split("@")[0]) {
    throw refusedPassword(
      "Le mot de passe doit être différent de votre adresse email.",
    );
  }

  if (
    commonPasswordService.isCommon(normalized) ||
    (await breachedPasswordService.isBreached(normalized))
  ) {
    throw refusedPassword(
      "Ce mot de passe est trop courant ou a fuité sur internet. Choisissez-en un autre.",
    );
  }
}

async function verifyPassword({ userId, password }) {
  const record = userId ? await passwordModel.findByUserId(userId) : null;
  return passwordHashService.verify(record?.hash ?? null, password);
}

async function savePassword(user, password) {
  await passwordModel.save(user.id, await passwordHashService.hash(password));
}

async function changePassword({
  userId,
  newPassword,
  currentSessionId,
  context = {},
}) {
  const user = await userViewModel.getProfile(userId);
  await assertAcceptable({ password: newPassword, email: user.email });

  await savePassword(user, newPassword);
  await sessionViewModel.revokeOtherSessions({
    userId,
    currentSessionId,
    reason: REVOKE_REASONS.PASSWORD_CHANGED,
    context,
  });

  await passwordLockoutViewModel.clear({ email: user.email });
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.PASSWORD_CHANGED,
    userId,
    context,
  });

  await loginAlertViewModel.sendPasswordChangedNotice({ user });
}

function canReset(user) {
  return (
    userViewModel.canLogInByEmail(user) && userViewModel.canUseSession(user)
  );
}

async function requestPasswordReset({ email, context = {} }) {
  const normalizedEmail = userViewModel.normalizeEmail(email);
  await emailCodeViewModel.assertCanSend(normalizedEmail);

  const user = await userViewModel.findByEmail(normalizedEmail);
  if (!canReset(user)) return;

  await emailCodeViewModel.issueCode({
    user,
    purpose: CODE_PURPOSES.PASSWORD_RESET,
    context,
  });
}

async function resetPassword({ email, code, newPassword, context = {} }) {
  const normalizedEmail = userViewModel.normalizeEmail(email);

  await assertAcceptable({ password: newPassword, email: normalizedEmail });

  const user = await userViewModel.findByEmail(normalizedEmail);
  if (!canReset(user)) throw createError("INVALID_CODE");

  const valid = await emailCodeViewModel.verifyCode({
    user,
    purpose: CODE_PURPOSES.PASSWORD_RESET,
    code,
  });
  if (!valid) {
    await securityEventViewModel.record({
      type: SECURITY_EVENTS.EMAIL_CODE_FAILED,
      userId: user.id,
      context,
      metadata: { purpose: CODE_PURPOSES.PASSWORD_RESET },
    });
    throw createError("INVALID_CODE");
  }

  await savePassword(user, newPassword);
  await sessionViewModel.revokeAllSessions({
    userId: user.id,
    reason: REVOKE_REASONS.PASSWORD_RESET,
    context,
  });
  await passwordLockoutViewModel.clear({ email: user.email });
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.PASSWORD_RESET,
    userId: user.id,
    context,
  });
  await loginAlertViewModel.sendPasswordChangedNotice({ user });
}

module.exports = {
  assertAcceptable,
  verifyPassword,
  changePassword,
  requestPasswordReset,
  resetPassword,
};
