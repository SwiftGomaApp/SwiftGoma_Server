const { prisma } = require("../../../config/database");

function findByUserId(userId) {
  return prisma.password.findUnique({ where: { userId } });
}

function save(userId, hash) {
  const data = { hash, changedAt: new Date() };
  return prisma.password.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
}

module.exports = { findByUserId, save };
