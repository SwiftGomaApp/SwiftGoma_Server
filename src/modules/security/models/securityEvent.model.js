const { prisma } = require("../../../config/database");

function create(data) {
  return prisma.securityEvent.create({ data });
}

module.exports = { create };
