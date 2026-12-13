const { CLIENT_TYPES, HEADERS } = require("../config/constants");
const { createError } = require("../errors");

const VALID_CLIENT_TYPES = new Set(Object.values(CLIENT_TYPES));

function clientType(req, res, next) {
  const value = req.get(HEADERS.CLIENT_TYPE);

  if (value === undefined) {
    req.clientType = null;
    return next();
  }

  const normalized = value.trim().toLowerCase();
  if (!VALID_CLIENT_TYPES.has(normalized)) {
    return next(createError("INVALID_CLIENT_TYPE"));
  }

  req.clientType = normalized;
  next();
}

function requireClientType(req, res, next) {
  if (!req.clientType) {
    return next(createError("INVALID_CLIENT_TYPE"));
  }
  next();
}

module.exports = { clientType, requireClientType };
