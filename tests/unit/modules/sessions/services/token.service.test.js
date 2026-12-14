const tokenService = require("../../../../../src/modules/sessions/services/token.service");

const SESSION_ID = "0193a6f2-7c4e-7d21-9b1a-3f5e8c2d4a10";

describe("token service", () => {
  afterEach(() => vi.useRealTimers());

  it("signs and verifies an access token", async () => {
    const { token, expiresAt } = await tokenService.signAccessToken({
      userId: "user-1",
      sessionId: SESSION_ID,
      role: "buyer",
    });

    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    await expect(tokenService.verifyAccessToken(token)).resolves.toEqual({
      userId: "user-1",
      sessionId: SESSION_ID,
      role: "buyer",
    });
  });

  it("reports an expired token as ACCESS_TOKEN_EXPIRED", async () => {
    const { token } = await tokenService.signAccessToken({
      userId: "u",
      sessionId: SESSION_ID,
      role: "buyer",
    });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 16 * 60 * 1000);

    await expect(tokenService.verifyAccessToken(token)).rejects.toMatchObject({
      code: "ACCESS_TOKEN_EXPIRED",
    });
  });

  it("rejects a tampered or garbage token as UNAUTHENTICATED", async () => {
    const { token } = await tokenService.signAccessToken({
      userId: "u",
      sessionId: SESSION_ID,
      role: "buyer",
    });
    const tampered = `${token.slice(0, -4)}AAAA`;

    await expect(
      tokenService.verifyAccessToken(tampered),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await expect(
      tokenService.verifyAccessToken("not-a-jwt"),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("builds and parses refresh tokens", () => {
    const secret = tokenService.generateSecret();
    const token = tokenService.buildRefreshToken(SESSION_ID, secret);

    expect(tokenService.parseRefreshToken(token)).toEqual({
      sessionId: SESSION_ID,
      secret,
    });
    expect(
      tokenService.secretMatches(secret, tokenService.hashSecret(secret)),
    ).toBe(true);
    expect(
      tokenService.secretMatches(
        tokenService.generateSecret(),
        tokenService.hashSecret(secret),
      ),
    ).toBe(false);
  });

  it("rejects malformed refresh tokens", () => {
    expect(tokenService.parseRefreshToken(undefined)).toBeNull();
    expect(tokenService.parseRefreshToken("abc")).toBeNull();
    expect(
      tokenService.parseRefreshToken(
        `not-a-uuid.${tokenService.generateSecret()}`,
      ),
    ).toBeNull();
    expect(tokenService.parseRefreshToken(`${SESSION_ID}.short`)).toBeNull();
  });
});
