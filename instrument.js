const Sentry = require("@sentry/node");
const env = require("./src/config/env");

Sentry.init({
  dsn: env.sentry.dsn,
  enabled: Boolean(env.sentry.dsn),
  environment: env.nodeEnv,
  release: env.sentry.release,
  tracesSampleRate: env.sentry.tracesSampleRate,
  shutdownTimeout: 2000,

  dataCollection: {
    userInfo: false,
    cookies: false,
    httpBodies: [],
    stackFrameVariables: false,
  },

  integrations: [
    Sentry.pinoIntegration({ log: { levels: ["warn", "error", "fatal"] } }),
  ],
});
