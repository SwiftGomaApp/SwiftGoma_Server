const validate = require("../../../src/middlewares/validate");
const { z } = require("../../../src/validators/zod");
const { paginationQuery } = require("../../../src/validators/common.validator");
const { createReq, createRes, nextError } = require("../../helpers/http");

describe("validate middleware", () => {
  it("puts parsed values (coerced + defaults) on req.validated", () => {
    const req = createReq({ query: { page: "2" } });
    const next = vi.fn();

    validate({ query: paginationQuery })(req, createRes(), next);

    expect(next).toHaveBeenCalledWith();
    expect(req.validated.query).toEqual({ page: 2, limit: 20 });
  });

  it("collects issues from every location with location and field", () => {
    const body = z.object({ phone: z.string().min(9) });
    const req = createReq({ query: { page: "0" }, body: {} });
    const next = vi.fn();

    validate({ query: paginationQuery, body })(req, createRes(), next);

    const err = nextError(next);
    expect(err.code).toBe("VALIDATION_FAILED");
    expect(err.status).toBe(400);
    expect(err.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ location: "query", field: "page" }),
        expect.objectContaining({ location: "body", field: "phone" }),
      ]),
    );
    expect(req.validated).toBeUndefined();
  });

  it("treats a missing body as an empty object", () => {
    const body = z.object({ name: z.string() });
    const req = createReq({ body: undefined });
    const next = vi.fn();

    validate({ body })(req, createRes(), next);

    expect(nextError(next).details[0]).toMatchObject({
      location: "body",
      field: "name",
    });
  });

  it("uses French messages (zod fr locale)", () => {
    const body = z.object({ name: z.string() });
    const next = vi.fn();

    validate({ body })(createReq({ body: {} }), createRes(), next);

    expect(nextError(next).details[0].message).not.toMatch(/^Invalid input/);
  });
});
