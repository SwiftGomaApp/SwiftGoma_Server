const csrfProtection = require("../../../src/middlewares/csrfProtection");
const { createReq, createRes, nextError } = require("../../helpers/http");

const ALLOWED_ORIGIN = "http://localhost:5173";

const authCookie = { "swg-access-token": "token" };

function run(reqOptions) {
  const next = vi.fn();
  csrfProtection(createReq(reqOptions), createRes(), next);
  return next;
}

describe("csrfProtection middleware", () => {
  it("lets safe methods through", () => {
    expect(run({ method: "GET", cookies: authCookie })).toHaveBeenCalledWith();
  });

  it("lets writes without auth cookies through (mobile / anonymous)", () => {
    expect(
      run({ method: "POST", headers: { Authorization: "Bearer x" } }),
    ).toHaveBeenCalledWith();
  });

  it("refuses a cookie write without X-Client-Type: web", () => {
    const next = run({
      method: "POST",
      cookies: authCookie,
      headers: { Origin: ALLOWED_ORIGIN },
    });

    expect(nextError(next).code).toBe("CSRF_FAILED");
  });

  it("refuses a cookie write from an unknown origin", () => {
    const next = run({
      method: "POST",
      cookies: authCookie,
      clientType: "web",
      headers: { Origin: "https://evil.example" },
    });

    expect(nextError(next).code).toBe("CSRF_FAILED");
  });

  it("refuses a cookie write without an Origin header", () => {
    const next = run({
      method: "DELETE",
      cookies: authCookie,
      clientType: "web",
    });

    expect(nextError(next).code).toBe("CSRF_FAILED");
  });

  it("also protects the refresh token cookie", () => {
    const next = run({
      method: "POST",
      cookies: { "swg-refresh-token": "token" },
    });

    expect(nextError(next).code).toBe("CSRF_FAILED");
  });

  it("accepts a cookie write from the web app's origin", () => {
    const next = run({
      method: "PATCH",
      cookies: authCookie,
      clientType: "web",
      headers: { Origin: ALLOWED_ORIGIN },
    });

    expect(next).toHaveBeenCalledWith();
  });
});
