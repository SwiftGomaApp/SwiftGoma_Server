const { prisma } = require("../../../config/database");

function activeWhere(extra = {}) {
  return { revokedAt: null, expiresAt: { gt: new Date() }, ...extra };
}

function create(data) {
  return prisma.session.create({ data });
}

function findById(id) {
  return prisma.session.findUnique({ where: { id } });
}

function findActiveWithDevice(userId) {
  return prisma.session.findMany({
    where: activeWhere({ userId }),
    select: {
      id: true,
      deviceId: true,
      device: { select: { lastSeenAt: true } },
    },
  });
}

function findActiveByUser(userId) {
  return prisma.session.findMany({
    where: activeWhere({ userId }),
    orderBy: { lastUsedAt: "desc" },
    include: {
      device: {
        select: {
          id: true,
          name: true,
          platform: true,
          app: true,
          appVersion: true,
        },
      },
    },
  });
}

function rotate({ id, currentHash, newHash, expiresAt, ip }) {
  const now = new Date();
  return prisma.session.updateMany({
    where: { id, refreshTokenHash: currentHash, revokedAt: null },
    data: {
      refreshTokenHash: newHash,
      rotatedAt: now,
      lastUsedAt: now,
      expiresAt,
      lastIp: ip ?? null,
    },
  });
}

function revoke(id, reason) {
  return prisma.session.updateMany({
    where: { id, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: reason },
  });
}

function revokeByDevices(deviceIds, reason) {
  return prisma.session.updateMany({
    where: { deviceId: { in: deviceIds }, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: reason },
  });
}

function revokeAllForUser(userId, reason, { exceptId } = {}) {
  return prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
    data: { revokedAt: new Date(), revokedReason: reason },
  });
}

module.exports = {
  create,
  findById,
  findActiveWithDevice,
  findActiveByUser,
  rotate,
  revoke,
  revokeByDevices,
  revokeAllForUser,
};
