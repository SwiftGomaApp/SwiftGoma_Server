const { USER_STATUSES } = require("../../../../config/constants");

function toIso(date) {
  return date ? date.toISOString() : null;
}

function presentUser(user) {
  const blocked =
    user.status === USER_STATUSES.SUSPENDED ||
    user.status === USER_STATUSES.BANNED;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: Boolean(user.emailVerifiedAt),
    role: user.role,
    status: user.status,
    statusReason: blocked ? user.statusReason : null,
    dateOfBirth: user.dateOfBirth
      ? user.dateOfBirth.toISOString().slice(0, 10)
      : null,
    avatarUrl: user.avatarUrl,
    profileCompleted: Boolean(user.profileCompletedAt),
    twoFactorEnabled: Boolean(user.twoFactorEnabledAt),
    createdAt: toIso(user.createdAt),
  };
}

function present(user) {
  return { success: true, data: { user: presentUser(user) } };
}

module.exports = { presentUser, present };
