const { rateLimit } = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const env = require("../config/env");
const { redis, redisKey } = require("../config/redis");
const { createError } = require("../errors");

function createRateLimiter({ name, windowMs, limit, skip, failOpen = false }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip,
    passOnStoreError: failOpen,
    store: new RedisStore({
      sendCommand: (...args) => redis.sendCommand(args),
      prefix: `${redisKey("rl", name)}:`,
    }),
    handler(req, res, next) {
      next(createError("TOO_MANY_REQUESTS"));
    },
  });
}

const globalLimiter = createRateLimiter({
  name: "global",
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.limit,
  skip: (req) => req.path === "/api/health",
  failOpen: true,
});

const strictLimiter = createRateLimiter({
  name: "strict",
  windowMs: 15 * 60 * 1000,
  limit: 10,
  failOpen: false,
});

const authLimiter = createRateLimiter({
  name: "auth",
  windowMs: 15 * 60 * 1000,
  limit: 30,
  failOpen: false,
});

module.exports = {
  createRateLimiter,
  globalLimiter,
  strictLimiter,
  authLimiter,
};
