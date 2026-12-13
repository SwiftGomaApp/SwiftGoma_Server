class AppError extends Error {
  constructor({
    status = 500,
    code = "INTERNAL_ERROR",
    message,
    details,
    cause,
  } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.isOperational = status < 500;
  }
}

module.exports = AppError;
