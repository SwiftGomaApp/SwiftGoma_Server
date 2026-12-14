const { prisma } = require("../../../config/database");

function findByClientId(userId, clientDeviceId) {
  return prisma.device.findUnique({
    where: { userId_clientDeviceId: { userId, clientDeviceId } },
  });
}

function upsert({ userId, clientDeviceId, data }) {
  return prisma.device.upsert({
    where: { userId_clientDeviceId: { userId, clientDeviceId } },
    create: { userId, clientDeviceId, ...data },
    update: data,
  });
}

function findManyForUser(userId) {
  return prisma.device.findMany({
    where: { userId },
    orderBy: { lastSeenAt: "desc" },
    include: {
      _count: {
        select: {
          sessions: {
            where: { revokedAt: null, expiresAt: { gt: new Date() } },
          },
        },
      },
    },
  });
}

function findOwned({ id, userId }) {
  return prisma.device.findFirst({ where: { id, userId } });
}

function update(id, data) {
  return prisma.device.update({ where: { id }, data });
}

function remove(id) {
  return prisma.device.deleteMany({ where: { id } });
}

function touch(id, ip) {
  return prisma.device.updateMany({
    where: { id },
    data: { lastSeenAt: new Date(), ...(ip ? { lastIp: ip } : {}) },
  });
}

module.exports = {
  findByClientId,
  upsert,
  findManyForUser,
  findOwned,
  update,
  remove,
  touch,
};
