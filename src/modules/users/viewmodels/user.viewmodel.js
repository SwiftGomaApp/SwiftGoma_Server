const { USER_ROLES, USER_STATUSES } = require("../../../config/constants");
const { createError } = require("../../../errors");
const userModel = require("../models/user.model");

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

module.exports = {
  normalizeEmail,
  findByEmail,
  getById,
  getProfile,
  createPendingUser,
  markEmailVerified,
  recordLogin,
  canUseSession,
};
