const sessionModel = require("../../../../../src/modules/sessions/models/session.model");
const tokenService = require("../../../../../src/modules/sessions/services/token.service");
const userViewModel = require("../../../../../src/modules/users/viewmodels/user.viewmodel");
const securityEventViewModel = require("../../../../../src/modules/security/viewmodels/securityEvent.viewmodel");
const sessionViewModel = require("../../../../../src/modules/sessions/viewmodels/session.viewmodel");
const deviceViewModel = require("../../../../../src/modules/devices/viewmodels/device.viewmodel");

const SESSION_ID = "0193a6f2-7c4e-7d21-9b1a-3f5e8c2d4a10";
const user = { id: "u1", role: "buyer", status: "active", deletedAt: null };

function sessionRecord(secret, extra = {}) {
  return {
    id: SESSION_ID,
    userId: user.id,
    deviceId: "d1",
    refreshTokenHash: tokenService.hashSecret(secret),
    revokedAt: null,
    rotatedAt: null,
    expiresAt: new Date(Date.now() + 86400000),
    ...extra,
  };
}

beforeEach(() => {
  vi.spyOn(securityEventViewModel, "record").mockResolvedValue();
  vi.spyOn(deviceViewModel, "touch").mockResolvedValue({ count: 1 });
});

describe("refreshSession", () => {
  it("rotates the refresh token and returns new tokens", async () => {
    const secret = tokenService.generateSecret();
    vi.spyOn(sessionModel, "findById").mockResolvedValue(sessionRecord(secret));
    vi.spyOn(userViewModel, "getById").mockResolvedValue(user);
    const rotate = vi
      .spyOn(sessionModel, "rotate")
      .mockResolvedValue({ count: 1 });

    const result = await sessionViewModel.refreshSession({
      refreshToken: tokenService.buildRefreshToken(SESSION_ID, secret),
    });

    expect(rotate).toHaveBeenCalledTimes(1);
    expect(result.refreshToken).not.toBe(
      tokenService.buildRefreshToken(SESSION_ID, secret),
    );
    expect(result.sessionId).toBe(SESSION_ID);
    expect(result.accessToken).toEqual(expect.any(String));

    expect(result.accessToken).toEqual(expect.any(String));
    expect(deviceViewModel.touch).toHaveBeenCalledWith("d1", {});
  });

  it("revokes the session when an old refresh token is reused", async () => {
    const current = tokenService.generateSecret();
    vi.spyOn(sessionModel, "findById").mockResolvedValue(
      sessionRecord(current),
    );
    const revoke = vi
      .spyOn(sessionModel, "revoke")
      .mockResolvedValue({ count: 1 });

    await expect(
      sessionViewModel.refreshSession({
        refreshToken: tokenService.buildRefreshToken(
          SESSION_ID,
          tokenService.generateSecret(),
        ),
      }),
    ).rejects.toMatchObject({ code: "INVALID_REFRESH_TOKEN" });
    expect(revoke).toHaveBeenCalledWith(SESSION_ID, "token_reuse");
  });

  it("only refuses (no revocation) right after a rotation: concurrent refresh", async () => {
    const current = tokenService.generateSecret();
    vi.spyOn(sessionModel, "findById").mockResolvedValue(
      sessionRecord(current, { rotatedAt: new Date() }),
    );
    const revoke = vi.spyOn(sessionModel, "revoke");

    await expect(
      sessionViewModel.refreshSession({
        refreshToken: tokenService.buildRefreshToken(
          SESSION_ID,
          tokenService.generateSecret(),
        ),
      }),
    ).rejects.toMatchObject({ code: "INVALID_REFRESH_TOKEN" });
    expect(revoke).not.toHaveBeenCalled();
  });

  it("refuses a revoked session and a malformed token", async () => {
    const secret = tokenService.generateSecret();
    vi.spyOn(sessionModel, "findById").mockResolvedValue(
      sessionRecord(secret, { revokedAt: new Date() }),
    );

    await expect(
      sessionViewModel.refreshSession({
        refreshToken: tokenService.buildRefreshToken(SESSION_ID, secret),
      }),
    ).rejects.toMatchObject({ code: "INVALID_REFRESH_TOKEN" });
    await expect(
      sessionViewModel.refreshSession({ refreshToken: "garbage" }),
    ).rejects.toMatchObject({
      code: "INVALID_REFRESH_TOKEN",
    });
  });
});

describe("authenticateAccessToken", () => {
  it("accepts a token whose session is active", async () => {
    const { token } = await tokenService.signAccessToken({
      userId: user.id,
      sessionId: SESSION_ID,
      role: "buyer",
    });
    vi.spyOn(sessionModel, "findById").mockResolvedValue(
      sessionRecord(tokenService.generateSecret()),
    );
    vi.spyOn(userViewModel, "getById").mockResolvedValue(user);

    await expect(
      sessionViewModel.authenticateAccessToken(token),
    ).resolves.toMatchObject({
      userId: user.id,
      sessionId: SESSION_ID,
      role: "buyer",
    });
  });

  it("refuses a token whose session was revoked (logout takes effect at once)", async () => {
    const { token } = await tokenService.signAccessToken({
      userId: user.id,
      sessionId: SESSION_ID,
      role: "buyer",
    });
    vi.spyOn(sessionModel, "findById").mockResolvedValue(
      sessionRecord(tokenService.generateSecret(), { revokedAt: new Date() }),
    );

    await expect(
      sessionViewModel.authenticateAccessToken(token),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });
});

describe("session management", () => {
  it("refuses to revoke another user's session", async () => {
    vi.spyOn(sessionModel, "findById").mockResolvedValue({
      id: "s2",
      userId: "someone-else",
      revokedAt: null,
    });

    await expect(
      sessionViewModel.revokeUserSession({
        userId: user.id,
        sessionId: "s2",
        currentSessionId: SESSION_ID,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("tells the route when the revoked session is the current one", async () => {
    vi.spyOn(sessionModel, "findById").mockResolvedValue({
      id: SESSION_ID,
      userId: user.id,
      deviceId: "d1",
      revokedAt: null,
    });
    vi.spyOn(sessionModel, "revoke").mockResolvedValue({ count: 1 });

    await expect(
      sessionViewModel.revokeUserSession({
        userId: user.id,
        sessionId: SESSION_ID,
        currentSessionId: SESSION_ID,
      }),
    ).resolves.toEqual({ current: true });
  });

  it("keeps the current session when signing out the others", async () => {
    const revokeAll = vi
      .spyOn(sessionModel, "revokeAllForUser")
      .mockResolvedValue({ count: 2 });

    await expect(
      sessionViewModel.revokeOtherSessions({
        userId: user.id,
        currentSessionId: SESSION_ID,
      }),
    ).resolves.toBe(2);
    expect(revokeAll).toHaveBeenCalledWith(user.id, "signed_out_others", {
      exceptId: SESSION_ID,
    });
  });
});
