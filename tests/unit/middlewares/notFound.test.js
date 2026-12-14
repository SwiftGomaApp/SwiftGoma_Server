const notFound = require("../../../src/middlewares/notFound");
const { createReq, createRes, nextError } = require("../../helpers/http");

describe("notFound middleware", () => {
  it("forwards a 404 ROUTE_NOT_FOUND to the error handler", () => {
    const next = vi.fn();

    notFound(createReq(), createRes(), next);

    expect(nextError(next)).toMatchObject({
      status: 404,
      code: "ROUTE_NOT_FOUND",
    });
  });
});
