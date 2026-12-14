const { COOKIES } = require("../config/constants");
const { createError } = require("../errors");
const sessionViewModel = require("../modules/sessions/viewmodels/session.viewmodel");

function extractAccessToken(req) {
  const header = req.get("Authorization");
  if (header && header.startsWith("Bearer ")) {
    return header.slice(7).trim() || null;
  }
  return req.cookies?.[COOKIES.ACCESS_TOKEN] || null;
}

async function requireAuth(req, res, next) {
  const token = extractAccessToken(req);
  if (!token) return next(createError("UNAUTHENTICATED"));

  try {
    req.auth = await sessionViewModel.authenticateAccessToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...roles) {
  const allowed = new Set(roles);
  return function requireRoleMiddleware(req, res, next) {
    if (!req.auth || !allowed.has(req.auth.role)) {
      return next(createError("FORBIDDEN"));
    }
    next();
  };
}

module.exports = { requireAuth, requireRole, extractAccessToken };
