const { prisma } = require("../../../config/database");

function create(data) {
  return prisma.actionToken.create({ data });
}

function findByHash(tokenHash) {
  return prisma.actionToken.findUnique({ where: { tokenHash } });
}

function markUsed(id) {
  return prisma.actionToken.updateMany({
    where: { id, usedAt: null },
    data: { usedAt: new Date() },
  });
}

module.exports = { create, findByHash, markUsed };
