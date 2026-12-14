process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "silent";
process.env.SENTRY_DSN = "";
process.env.REDIS_URL = "redis://127.0.0.1:6379";
process.env.CORS_ORIGINS = "http://localhost:5173";
process.env.AUTH_ACCESS_TOKEN_SECRET =
  "test-access-token-secret-that-is-at-least-32-bytes";
process.env.AUTH_CODE_PEPPER =
  "test-code-pepper-that-is-also-at-least-32-bytes";

process.env.EMAIL_TRANSPORT = "log";
process.env.APP_ANDROID_MIN_VERSION = "1.2.0";
process.env.APP_ANDROID_LATEST_VERSION = "1.5.0";
process.env.APP_ANDROID_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.swiftgoma.app";
process.env.APP_IOS_MIN_VERSION = "";
process.env.APP_IOS_LATEST_VERSION = "";
process.env.APP_IOS_STORE_URL = "";
process.env.DATABASE_URL =
  "postgresql://test:test@127.0.0.1:5432/swiftgoma_test";
