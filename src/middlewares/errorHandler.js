const env = require("../config/env");
const logger = require("../utils/logger");
const { AppError, createError } = require("../errors");

const BODY_PARSER_ERRORS = {
  "entity.parse.failed": "INVALID_JSON",
  "entity.too.large": "PAYLOAD_TOO_LARGE",
  "parameters.too.many": "PAYLOAD_TOO_LARGE",
  "encoding.unsupported": "UNSUPPORTED_MEDIA_TYPE",
  "charset.unsupported": "UNSUPPORTED_MEDIA_TYPE",
  "request.aborted": "BAD_REQUEST",
  "request.size.invalid": "BAD_REQUEST",
};

const PRISMA_ERRORS = {
  P2002: "CONFLICT",
  P2025: "NOT_FOUND",
};

function toAppError(err) {
  if (err instanceof AppError) return err;
  if (err && BODY_PARSER_ERRORS[err.type]) {
    return createError(BODY_PARSER_ERRORS[err.type], { cause: err });
  }
  if (
    err?.name === "PrismaClientKnownRequestError" &&
    PRISMA_ERRORS[err.code]
  ) {
    return createError(PRISMA_ERRORS[err.code], { cause: err });
  }
  return createError("INTERNAL_ERROR", { cause: err });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const appError = toAppError(err);
  const log = req.log || logger;

  if (appError.status >= 500) {
    log.error({ err }, "Unhandled error");
  } else {
    log.warn(
      { code: appError.code, status: appError.status },
      appError.message,
    );
  }

  res.status(appError.status).json({
    success: false,
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details ? { details: appError.details } : {}),
      requestId: req.id,
      ...(!env.isProduction && appError.status >= 500
        ? { stack: err.stack }
        : {}),
    },
  });
}

module.exports = errorHandler;
