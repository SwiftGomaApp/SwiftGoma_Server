const env = require("../config/env");
const { CLIENT_TYPES, COOKIES } = require("../config/constants");
const { createError } = require("../errors");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const allowedOrigins = new Set(env.corsOrigins);

function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const cookies = req.cookies || {};
  const usesAuthCookie = Boolean(
    cookies[COOKIES.ACCESS_TOKEN] || cookies[COOKIES.REFRESH_TOKEN],
  );
  if (!usesAuthCookie) return next();

  const origin = req.get("Origin");
  const isTrusted =
    req.clientType === CLIENT_TYPES.WEB &&
    Boolean(origin) &&
    allowedOrigins.has(origin);

  if (!isTrusted) {
    return next(createError("CSRF_FAILED"));
  }
  next();
}

module.exports = csrfProtection;
