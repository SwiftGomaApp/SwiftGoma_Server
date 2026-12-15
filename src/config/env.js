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

function toOptional(value) {
  const trimmed = (value || "").trim();
  return trimmed === "" ? null : trimmed;
}

const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";
const redisKeyPrefix = process.env.REDIS_KEY_PREFIX || "swg:";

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
  redis: {
    url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
    keyPrefix: redisKeyPrefix,
    connectTimeoutMs: toNumber(process.env.REDIS_CONNECT_TIMEOUT_MS, 10000),
  },
  queue: {
    prefix: `${redisKeyPrefix}bull`,
    workerShutdownTimeoutMs: toNumber(
      process.env.WORKER_SHUTDOWN_TIMEOUT_MS,
      30000,
    ),
  },
  database: {
    url: process.env.DATABASE_URL || "",
    poolMax: toNumber(process.env.DATABASE_POOL_MAX, 10),
    connectTimeoutMs: toNumber(process.env.DATABASE_CONNECT_TIMEOUT_MS, 5000),
  },

  email: {
    transport: process.env.EMAIL_TRANSPORT || (isProduction ? "smtp" : "log"),
    smtp: {
      host: process.env.SMTP_HOST || "smtp.hostinger.com",
      port: toNumber(process.env.SMTP_PORT, 465),
      user: process.env.SMTP_USER || "",
      pass: process.env.SMTP_PASS || "",
      maxConnections: toNumber(process.env.SMTP_MAX_CONNECTIONS, 3),
    },
    from: {
      name: process.env.MAIL_FROM_NAME || "SwiftGoma",
      address: process.env.MAIL_FROM_ADDRESS || "info@swiftgoma.com",
    },
    replyTo: toOptional(process.env.MAIL_REPLY_TO),
  },
  brand: {
    name: "SwiftGoma",
    websiteUrl: process.env.BRAND_WEBSITE_URL || "https://swiftgoma.com",
    logoUrl:
      process.env.BRAND_LOGO_URL || "https://cdn.swiftgoma.com/logo-icon.png",
    termsUrl:
      process.env.BRAND_TERMS_URL || "https://swiftgoma.com/legal/terms",
    privacyUrl:
      process.env.BRAND_PRIVACY_URL || "https://swiftgoma.com/legal/privacy",
    helpUrl: process.env.BRAND_HELP_URL || "https://swiftgoma.com/help",
  },

  auth: {
    accessTokenSecret: process.env.AUTH_ACCESS_TOKEN_SECRET || "",
    codePepper: process.env.AUTH_CODE_PEPPER || "",
    accessTokenTtlSeconds: toNumber(
      process.env.AUTH_ACCESS_TOKEN_TTL_SECONDS,
      15 * 60,
    ),
    refreshTokenTtlDays: toNumber(process.env.AUTH_REFRESH_TOKEN_TTL_DAYS, 30),
    cookieDomain: toOptional(process.env.AUTH_COOKIE_DOMAIN),
    notMeUrl: toOptional(process.env.AUTH_NOT_ME_URL),
    issuer: "swiftgoma-api",
    audience: "swiftgoma",
  },

  mobileApps: {
    android: {
      minVersion: toOptional(process.env.APP_ANDROID_MIN_VERSION),
      latestVersion: toOptional(process.env.APP_ANDROID_LATEST_VERSION),
      storeUrl: toOptional(process.env.APP_ANDROID_STORE_URL),
    },
    ios: {
      minVersion: toOptional(process.env.APP_IOS_MIN_VERSION),
      latestVersion: toOptional(process.env.APP_IOS_LATEST_VERSION),
      storeUrl: toOptional(process.env.APP_IOS_STORE_URL),
    },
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
