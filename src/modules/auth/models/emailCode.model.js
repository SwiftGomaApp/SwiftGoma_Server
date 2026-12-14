const { prisma } = require("../../../config/database");

function create(data) {
  return prisma.emailCode.create({ data });
}

function invalidateActive({ userId, purpose }) {
  return prisma.emailCode.updateMany({
    where: { userId, purpose, consumedAt: null },
    data: { consumedAt: new Date() },
  });
}

function findLatestActive({ userId, purpose }) {
  return prisma.emailCode.findFirst({
    where: { userId, purpose, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
}

function incrementAttempts(id) {
  return prisma.emailCode.update({
    where: { id },
    data: { attempts: { increment: 1 } },
  });
}

function consume(id) {
  return prisma.emailCode.updateMany({
    where: { id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
}

module.exports = {
  create,
  invalidateActive,
  findLatestActive,
  incrementAttempts,
  consume,
};
