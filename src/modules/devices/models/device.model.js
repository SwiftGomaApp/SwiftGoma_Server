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

module.exports = { findByClientId, upsert };
