const pino = require("pino");
const env = require("../config/env");

const usePretty = !env.isProduction && !env.isTest && process.stdout.isTTY;

const logger = pino({
  level: env.logLevel,
  base: { service: env.appName, version: env.appVersion, env: env.nodeEnv },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      'res.headers["set-cookie"]',
      "*.password",
      "*.newPassword",
      "*.otp",
      "*.otpCode",
      "*.smsCode",
      "*.pin",
      "*.token",
      "*.accessToken",
      "*.refreshToken",
      "*.totpSecret",
      "*.recoveryCode",
    ],
    censor: "[Redacted]",
  },
  ...(usePretty
    ? {
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:HH:MM:ss",
            ignore: "pid,hostname,service,version,env",
          },
        },
      }
    : {}),
});

module.exports = logger;
