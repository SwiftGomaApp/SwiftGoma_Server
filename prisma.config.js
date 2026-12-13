const fs = require("node:fs");
const path = require("node:path");
const { defineConfig } = require("prisma/config");

const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

module.exports = defineConfig({
  schema: path.join("prisma", "schema.prisma"),
  migrations: {
    path: path.join("prisma", "migrations"),
  },
  datasource: {
    url: process.env.DATABASE_DIRECT_URL || process.env.DATABASE_URL,
  },
});
