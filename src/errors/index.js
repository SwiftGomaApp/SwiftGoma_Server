const AppError = require("./AppError");
const ERROR_CATALOG = require("./errorCatalog");

function createError(code, { message, details, cause } = {}) {
  const definition = ERROR_CATALOG[code] || ERROR_CATALOG.INTERNAL_ERROR;
  return new AppError({
    status: definition.status,
    code: ERROR_CATALOG[code] ? code : "INTERNAL_ERROR",
    message: message || definition.message,
    details,
    cause,
  });
}

module.exports = { AppError, ERROR_CATALOG, createError };
