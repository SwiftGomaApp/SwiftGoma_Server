const { version } = require("../../package.json");

function toNumber(value, fallback) {
  if (value === undefined || value === "") return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function toList(value) {
  return (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";

const env = {
  nodeEnv,
  isProduction,
  isTest: nodeEnv === "test",
  appName: "swiftgoma-server",
  appVersion: version,
  port: toNumber(process.env.PORT, 3000),
  logLevel: process.env.LOG_LEVEL || (isProduction ? "info" : "debug"),
  trustProxy: toNumber(process.env.TRUST_PROXY, 0),
  shutdownTimeoutMs: toNumber(process.env.SHUTDOWN_TIMEOUT_MS, 10000),
  corsOrigins: toList(process.env.CORS_ORIGINS),
  rateLimit: {
    windowMs: toNumber(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    limit: toNumber(process.env.RATE_LIMIT_MAX, 300),
  },
  sentry: {
    dsn: process.env.SENTRY_DSN || "",
    release: process.env.SENTRY_RELEASE || `swiftgoma-server@${version}`,
    tracesSampleRate: toNumber(
      process.env.SENTRY_TRACES_SAMPLE_RATE,
      isProduction ? 0.1 : 1.0,
    ),
  },
};

module.exports = env;
