const errorHandler = require("../../../src/middlewares/errorHandler");
const { createError, ERROR_CATALOG } = require("../../../src/errors");
const { createReq, createRes } = require("../../helpers/http");

function handle(err, { req = createReq(), res = createRes() } = {}) {
  const next = vi.fn();
  errorHandler(err, req, res, next);
  return { res, next };
}

describe("errorHandler middleware", () => {
  it("returns an AppError with its status, code, message, details and requestId", () => {
    const details = [{ field: "phone", message: "Numéro invalide." }];
    const { res } = handle(createError("VALIDATION_FAILED", { details }));

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: "VALIDATION_FAILED",
        message: ERROR_CATALOG.VALIDATION_FAILED.message,
        details,
        requestId: "test-request-id",
      },
    });
  });

  it("maps body-parser JSON errors to 400 INVALID_JSON", () => {
    const err = Object.assign(new Error("Unexpected token"), {
      type: "entity.parse.failed",
      status: 400,
    });
    const { res } = handle(err);

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });

  it("maps body-parser size errors to 413 PAYLOAD_TOO_LARGE", () => {
    const err = Object.assign(new Error("too large"), {
      type: "entity.too.large",
      status: 413,
    });

    expect(handle(err).res.statusCode).toBe(413);
  });

  it("hides unknown errors behind 500 INTERNAL_ERROR (French message)", () => {
    const { res } = handle(new Error("database exploded"));

    expect(res.statusCode).toBe(500);
    expect(res.body.error.code).toBe("INTERNAL_ERROR");
    expect(res.body.error.message).toBe(ERROR_CATALOG.INTERNAL_ERROR.message);
    expect(res.body.error.message).not.toContain("database exploded");
  });

  it("includes the stack for 500s outside production", () => {
    const { res } = handle(new Error("boom"));

    expect(res.body.error.stack).toContain("boom");
  });

  it("never includes a stack for 4xx errors", () => {
    expect(
      handle(createError("NOT_FOUND")).res.body.error.stack,
    ).toBeUndefined();
  });

  it("delegates to Express when headers were already sent", () => {
    const err = new Error("late");
    const res = createRes({ headersSent: true });
    const { next } = handle(err, { res });

    expect(next).toHaveBeenCalledWith(err);
    expect(res.body).toBeUndefined();
  });

  it("logs 4xx as warn and 5xx as error on the request logger", () => {
    const req = createReq();
    req.log = { warn: vi.fn(), error: vi.fn() };

    handle(createError("NOT_FOUND"), { req });
    handle(new Error("boom"), { req });

    expect(req.log.warn).toHaveBeenCalledTimes(1);
    expect(req.log.error).toHaveBeenCalledTimes(1);
  });
});
