const { prisma } = require("../../../config/database");

function create(data) {
  return prisma.session.create({ data });
}

function findById(id) {
  return prisma.session.findUnique({ where: { id } });
}

function findActiveWithDevice(userId) {
  return prisma.session.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    select: {
      id: true,
      deviceId: true,
      device: {
        select: { lastSeenAt: true },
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
    data: {
      revokedAt: new Date(),
      revokedReason: reason,
    },
  });
}

function revokeByDevices(deviceIds, reason) {
  return prisma.session.updateMany({
    where: { deviceId: { in: deviceIds }, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: reason },
  });
}

module.exports = {
  create,
  findById,
  findActiveWithDevice,
  rotate,
  revoke,
  revokeByDevices,
};