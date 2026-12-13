const {
  clientType,
  requireClientType,
} = require("../../../src/middlewares/clientType");
const { createReq, createRes, nextError } = require("../../helpers/http");

describe("clientType middleware", () => {
  it("sets null when the header is missing", () => {
    const req = createReq();
    const next = vi.fn();

    clientType(req, createRes(), next);

    expect(req.clientType).toBeNull();
    expect(next).toHaveBeenCalledWith();
  });

  it("normalizes case and spaces", () => {
    const req = createReq({ headers: { "X-Client-Type": "  Web " } });
    const next = vi.fn();

    clientType(req, createRes(), next);

    expect(req.clientType).toBe("web");
    expect(next).toHaveBeenCalledWith();
  });

  it("rejects an unknown client type", () => {
    const next = vi.fn();

    clientType(
      createReq({ headers: { "X-Client-Type": "tv" } }),
      createRes(),
      next,
    );

    expect(nextError(next).code).toBe("INVALID_CLIENT_TYPE");
  });
});

describe("requireClientType middleware", () => {
  it("fails when no client type was sent", () => {
    const next = vi.fn();

    requireClientType(createReq({ clientType: null }), createRes(), next);

    expect(nextError(next).code).toBe("INVALID_CLIENT_TYPE");
  });

  it("passes when a client type is set", () => {
    const next = vi.fn();

    requireClientType(createReq({ clientType: "mobile" }), createRes(), next);

    expect(next).toHaveBeenCalledWith();
  });
});
