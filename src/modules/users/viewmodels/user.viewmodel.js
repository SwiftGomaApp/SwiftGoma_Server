const { USER_ROLES, USER_STATUSES } = require("../../../config/constants");
const { createError } = require("../../../errors");
const userModel = require("../models/user.model");

const SECURITY_LOCK_REASON =
  "Compte verrouillé après le signalement d'une connexion inconnue. Contactez le support pour le récupérer.";

function normalizeEmail(email) {
  return String(email ?? "")
    .trim()
    .toLowerCase();
}

function findByEmail(email) {
  return userModel.findByEmail(normalizeEmail(email));
}

function getById(id) {
  return userModel.findById(id);
}

async function getProfile(id) {
  const user = await userModel.findById(id);
  if (!user || user.deletedAt) throw createError("NOT_FOUND");
  return user;
}

function createPendingUser({ name, email, dateOfBirth, role, app, consents }) {
  return userModel.createWithConsents({
    user: {
      name,
      email: normalizeEmail(email),
      dateOfBirth,
      role,
      signupApp: app,
      status: USER_STATUSES.PENDING,
    },
    consents,
  });
}

function markEmailVerified(user) {
  const now = new Date();
  return userModel.update(user.id, {
    emailVerifiedAt: now,
    profileCompletedAt: user.profileCompletedAt ?? now,
    status:
      user.role === USER_ROLES.RIDER
        ? USER_STATUSES.PENDING
        : USER_STATUSES.ACTIVE,
  });
}

function recordLogin(userId) {
  return userModel.update(userId, { lastLoginAt: new Date() });
}

function canUseSession(user) {
  return Boolean(
    user &&
    !user.deletedAt &&
    user.status !== USER_STATUSES.SUSPENDED &&
    user.status !== USER_STATUSES.BANNED,
  );
}

/** Email code and password logins: verified accounts, never Admin/Support */
function canLogInByEmail(user) {
  return Boolean(
    user &&
    user.emailVerifiedAt &&
    !user.deletedAt &&
    user.role !== USER_ROLES.ADMIN &&
    user.role !== USER_ROLES.SUPPORT,
  );
}

async function lockForSecurity(user) {
  if (user.status === USER_STATUSES.BANNED) return user;
  return userModel.update(user.id, {
    status: USER_STATUSES.SUSPENDED,
    statusReason: SECURITY_LOCK_REASON,
  });
}

module.exports = {
  SECURITY_LOCK_REASON,
  normalizeEmail,
  findByEmail,
  getById,
  getProfile,
  createPendingUser,
  markEmailVerified,
  recordLogin,
  canUseSession,
  canLogInByEmail,
  lockForSecurity,
};
