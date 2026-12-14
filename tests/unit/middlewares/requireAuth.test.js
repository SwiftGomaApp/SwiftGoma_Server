const sessionViewModel = require("../../../src/modules/sessions/viewmodels/session.viewmodel");
const { createError } = require("../../../src/errors");
const {
  requireAuth,
  requireRole,
  requireRecentAuth,
} = require("../../../src/middlewares/requireAuth");
const { createReq, createRes, nextError } = require("../../helpers/http");

describe("requireAuth", () => {
  it("fails without a token", async () => {
    const next = vi.fn();

    await requireAuth(createReq(), createRes(), next);

    expect(nextError(next).code).toBe("UNAUTHENTICATED");
  });

  it("uses the Bearer token (mobile)", async () => {
    const auth = vi
      .spyOn(sessionViewModel, "authenticateAccessToken")
      .mockResolvedValue({ userId: "u1", sessionId: "s1", role: "buyer" });
    const req = createReq({ headers: { Authorization: "Bearer abc" } });
    const next = vi.fn();

    await requireAuth(req, createRes(), next);

    expect(auth).toHaveBeenCalledWith("abc");
    expect(req.auth.userId).toBe("u1");
    expect(next).toHaveBeenCalledWith();
  });

  it("uses the access cookie (web)", async () => {
    const auth = vi
      .spyOn(sessionViewModel, "authenticateAccessToken")
      .mockResolvedValue({ userId: "u1" });
    const next = vi.fn();

    await requireAuth(
      createReq({ cookies: { "swg-access-token": "cookie-token" } }),
      createRes(),
      next,
    );

    expect(auth).toHaveBeenCalledWith("cookie-token");
  });

  it("forwards ACCESS_TOKEN_EXPIRED so the client refreshes", async () => {
    vi.spyOn(sessionViewModel, "authenticateAccessToken").mockRejectedValue(
      createError("ACCESS_TOKEN_EXPIRED"),
    );
    const next = vi.fn();

    await requireAuth(
      createReq({ headers: { Authorization: "Bearer old" } }),
      createRes(),
      next,
    );

    expect(nextError(next).code).toBe("ACCESS_TOKEN_EXPIRED");
  });
});

describe("requireRole", () => {
  it("allows listed roles and refuses others", () => {
    const next = vi.fn();
    requireRole("admin")(createReq({}), createRes(), next);
    expect(nextError(next).code).toBe("FORBIDDEN");

    const ok = vi.fn();
    const req = createReq({});
    req.auth = { role: "admin" };
    requireRole("admin")(req, createRes(), ok);
    expect(ok).toHaveBeenCalledWith();
  });
});

describe("requireRecentAuth", () => {
  it("allows a login from less than 10 minutes ago", () => {
    const req = createReq({});
    req.auth = { authenticatedAt: new Date(Date.now() - 5 * 60 * 1000) };
    const next = vi.fn();

    requireRecentAuth(req, createRes(), next);

    expect(next).toHaveBeenCalledWith();
  });

  it("asks to log in again after 10 minutes", () => {
    const req = createReq({});
    req.auth = { authenticatedAt: new Date(Date.now() - 11 * 60 * 1000) };
    const next = vi.fn();

    requireRecentAuth(req, createRes(), next);

    expect(nextError(next).code).toBe("REAUTH_REQUIRED");
  });
});
