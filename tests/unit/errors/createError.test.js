const { AppError, ERROR_CATALOG, createError } = require("../../../src/errors");

describe("createError", () => {
  it("builds an AppError from a catalog code", () => {
    const err = createError("NOT_FOUND");

    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(404);
    expect(err.code).toBe("NOT_FOUND");
    expect(err.message).toBe(ERROR_CATALOG.NOT_FOUND.message);
    expect(err.isOperational).toBe(true);
  });

  it("accepts a custom message, details and cause", () => {
    const cause = new Error("root cause");
    const details = [{ field: "phone", message: "Numéro invalide." }];
    const err = createError("VALIDATION_FAILED", {
      message: "Custom",
      details,
      cause,
    });

    expect(err.message).toBe("Custom");
    expect(err.details).toEqual(details);
    expect(err.cause).toBe(cause);
  });

  it("falls back to INTERNAL_ERROR for an unknown code", () => {
    const err = createError("DOES_NOT_EXIST");

    expect(err.status).toBe(500);
    expect(err.code).toBe("INTERNAL_ERROR");
    expect(err.isOperational).toBe(false);
  });

  it("has a valid HTTP error status and a message for every catalog entry", () => {
    for (const [code, entry] of Object.entries(ERROR_CATALOG)) {
      expect(Number.isInteger(entry.status), code).toBe(true);
      expect(entry.status, code).toBeGreaterThanOrEqual(400);
      expect(entry.status, code).toBeLessThan(600);
      expect(entry.message.length, code).toBeGreaterThan(0);
    }
  });
});
