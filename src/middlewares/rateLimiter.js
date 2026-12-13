const { rateLimit } = require("express-rate-limit");
const env = require("../config/env");
const { createError } = require("../errors");

function createRateLimiter({ windowMs, limit, skip } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip,
    handler(req, res, next) {
      next(createError("TOO_MANY_REQUESTS"));
    },
  });
}

const globalLimiter = createRateLimiter({
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.limit,
  skip: (req) => req.path === "/api/health",
});

const strictLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
});

module.exports = { createRateLimiter, globalLimiter, strictLimiter };
