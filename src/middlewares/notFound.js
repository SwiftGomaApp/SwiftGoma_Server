const { createError } = require("../errors");

function notFound(req, res, next) {
  next(createError("ROUTE_NOT_FOUND"));
}

module.exports = notFound;
