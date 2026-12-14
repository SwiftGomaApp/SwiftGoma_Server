const { prisma } = require("../../../config/database");

function findByEmail(email) {
  return prisma.user.findUnique({ where: { email } });
}

function findById(id) {
  return prisma.user.findUnique({ where: { id } });
}

function createWithConsents({ user, consents }) {
  return prisma.user.create({
    data: { ...user, consents: { create: consents } },
  });
}

function update(id, data) {
  return prisma.user.update({ where: { id }, data });
}

module.exports = { findByEmail, findById, createWithConsents, update };
