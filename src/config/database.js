const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const env = require("./env");
const logger = require("../utils/logger");
const withTimeout = require("../utils/withTimeout");

const adapter = new PrismaPg(
  {
    connectionString: env.database.url,
    max: env.database.poolMax,
    connectionTimeoutMillis: env.database.connectTimeoutMs,
    idleTimeoutMillis: 30000,
    application_name: env.isTest ? "swiftgoma-test" : env.appName,
  },
  {
    onPoolError(err) {
      logger.error({ err }, "PostgreSQL pool error");
    },
  },
);

const prisma = new PrismaClient({ adapter });

async function connectDatabase() {
  if (!env.database.url) {
    throw new Error("DATABASE_URL is not set");
  }
  await withTimeout(
    prisma.$queryRaw`SELECT 1`,
    env.database.connectTimeoutMs,
    `PostgreSQL not reachable after ${env.database.connectTimeoutMs} ms`,
  );
  logger.info("PostgreSQL ready");
}

async function closeDatabase() {
  await prisma.$disconnect();
}

async function pingDatabase() {
  try {
    await withTimeout(
      prisma.$queryRaw`SELECT 1`,
      2000,
      "PostgreSQL ping timed out",
    );
    return true;
  } catch {
    return false;
  }
}

module.exports = { prisma, connectDatabase, closeDatabase, pingDatabase };
