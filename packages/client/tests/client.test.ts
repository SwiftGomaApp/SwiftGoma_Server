import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, createClient, createMemoryStorage, type SwiftGomaClient } from "../src/index";
import {
  expiredSessionStorage,
  fail,
  fakeServer,
  mobilePlatform,
  ok,
  sessionPayload,
  testUser,
  validSessionStorage,
  webPlatform,
} from "./helpers";

const BASE = "https://api.example.test";
let clients: SwiftGomaClient[] = [];

function track(client: SwiftGomaClient): SwiftGomaClient {
  clients.push(client);
  return client;
}

afterEach(() => {
  for (const client of clients) client.dispose();
  clients = [];
  vi.useRealTimers();
});

describe("login (mobile)", () => {
  it("sends the mobile headers and the device, then stores the Bearer tokens", async () => {
    const storage = createMemoryStorage();
    const server = fakeServer((req) => {
      if (req.url === "/v1/auth/login/email-code/verify") return ok(sessionPayload(1));
      if (req.url === "/v1/users/me") return ok({ user: testUser });
      return fail(404, "ROUTE_NOT_FOUND");
    });
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(storage), adapter: server.adapter }));

    const result = await client.auth.verifyLoginCode({ email: "test@example.com", code: "123456" });

    expect(result.user.id).toBe("u1");
    expect(client.getState()).toEqual({ status: "authenticated", user: testUser });

    const login = server.calls[0]!;
    expect(login.headers.get("X-Client-Type")).toBe("mobile");
    expect(login.headers.get("X-App-Platform")).toBe("android");
    expect(login.headers.get("X-App-Version")).toBe("1.2.0");
    expect(login.headers.get("Authorization")).toBeFalsy();
    expect(login.data).toMatchObject({
      app: "buyer",
      device: { name: "Test phone", platform: "android", appVersion: "1.2.0" },
    });
    expect(String((login.data!.device as { id: string }).id).length).toBeGreaterThanOrEqual(8);

    await client.users.me();
    expect(server.calls[1]!.headers.get("Authorization")).toBe("Bearer access-1");
    expect(JSON.parse((await storage.getItem("swg.session"))!)).toMatchObject({ refreshToken: "refresh-1" });
  });

  it("keeps the same device ID across logins", async () => {
    const storage = createMemoryStorage();
    const server = fakeServer(() => ok(sessionPayload(1)));
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(storage), adapter: server.adapter }));

    await client.auth.verifyLoginCode({ email: "a@example.com", code: "111111" });
    await client.auth.verifyLoginCode({ email: "a@example.com", code: "222222" });

    const ids = server.calls.map((c) => (c.data!.device as { id: string }).id);
    expect(ids[0]).toBe(ids[1]);
  });

  it("refuses to start on mobile without an app version", () => {
    expect(() =>
      createClient({ baseUrl: BASE, app: "buyer", platform: { ...mobilePlatform(), appVersion: null } }),
    ).toThrow(/appVersion is required/);
  });
});

describe("passwords", () => {
  it("logs in with a password and stores the session", async () => {
    const storage = createMemoryStorage();
    const server = fakeServer(() => ok(sessionPayload(1)));
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(storage), adapter: server.adapter }));

    await client.auth.loginWithPassword({ email: "test@example.com", password: "un cheval vert" });

    expect(server.calls[0]).toMatchObject({
      method: "POST",
      url: "/v1/auth/login/password",
      data: { email: "test@example.com", password: "un cheval vert", app: "buyer", device: { platform: "android" } },
    });
    expect(client.getState()).toEqual({ status: "authenticated", user: testUser });
    const saved = (await storage.getItem("swg.session"))!;
    expect(JSON.parse(saved)).toMatchObject({ refreshToken: "refresh-1" });
    expect(saved).not.toContain("un cheval vert");
  });

  it("reports wrong credentials without trying a refresh", async () => {
    const server = fakeServer(() => fail(401, "INVALID_CREDENTIALS"));
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(), adapter: server.adapter }));

    await expect(client.auth.loginWithPassword({ email: "a@example.com", password: "x" })).rejects.toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
    });
    expect(server.calls).toHaveLength(1);
    expect(client.getState().status).not.toBe("authenticated");
  });

  it("gives the remaining lockout time", async () => {
    const server = fakeServer(() => ({
      ...(fail(429, "PASSWORD_LOGIN_LOCKED", { details: { retryAfterSeconds: 900 } }) as { status: number; data: unknown }),
      headers: { "retry-after": "900" },
    }));
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(), adapter: server.adapter }));

    await expect(client.auth.loginWithPassword({ email: "a@example.com", password: "x" })).rejects.toMatchObject({
      code: "PASSWORD_LOGIN_LOCKED",
      retryAfterSeconds: 900,
    });
  });

  it("resets a forgotten password without logging in", async () => {
    const server = fakeServer((req) =>
      req.url === "/v1/auth/password/forgot" ? ok({ message: "Code envoyé" }, 202) : { status: 204 },
    );
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(), adapter: server.adapter }));

    await client.auth.requestPasswordReset({ email: "a@example.com" });
    await client.auth.resetPassword({ email: "a@example.com", code: "123456", newPassword: "un cheval vert" });

    expect(server.calls.map((c) => [c.method, c.url, c.data])).toEqual([
      ["POST", "/v1/auth/password/forgot", { email: "a@example.com" }],
      ["POST", "/v1/auth/password/reset", { email: "a@example.com", code: "123456", newPassword: "un cheval vert" }],
    ]);
    expect(client.getState().status).not.toBe("authenticated");
  });

  it("sets the password with the current session and stays logged in", async () => {
    const server = fakeServer(() => ({ status: 204 }));
    const client = track(
      createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(validSessionStorage()), adapter: server.adapter }),
    );
    await client.init();

    await client.users.setPassword("un cheval vert");

    const call = server.calls.find((c) => c.url === "/v1/users/me/password")!;
    expect(call).toMatchObject({ method: "PUT", data: { newPassword: "un cheval vert" } });
    expect(call.headers.get("Authorization")).toBe("Bearer access-1");
    expect(client.getState().status).toBe("authenticated");
  });

  it("asks for a fresh login when the session is too old to change the password", async () => {
    const server = fakeServer(() => fail(403, "REAUTH_REQUIRED"));
    const client = track(
      createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(validSessionStorage()), adapter: server.adapter }),
    );
    const reauth = vi.fn();
    client.on("reauthRequired", reauth);

    await expect(client.users.setPassword("un cheval vert")).rejects.toMatchObject({ code: "REAUTH_REQUIRED" });

    expect(reauth).toHaveBeenCalledOnce();
  });
});

describe("token refresh", () => {
  it("refreshes before sending when the access token is about to expire", async () => {
    const server = fakeServer((req) => {
      if (req.url === "/v1/auth/refresh") return ok(sessionPayload(2));
      if (req.url === "/v1/users/me") return ok({ user: testUser });
      return fail(404, "ROUTE_NOT_FOUND");
    });
    const client = track(
      createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(expiredSessionStorage()), adapter: server.adapter }),
    );

    await client.users.me();

    expect(server.calls.map((c) => c.url)).toEqual(["/v1/auth/refresh", "/v1/users/me"]);
    expect(server.calls[0]!.data).toEqual({ refreshToken: "refresh-1" });
    expect(server.calls[1]!.headers.get("Authorization")).toBe("Bearer access-2");
  });

  it("runs a single refresh for many parallel requests", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const server = fakeServer(async (req) => {
      if (req.url === "/v1/auth/refresh") {
        await gate;
        return ok(sessionPayload(2));
      }
      return ok({ sessions: [] });
    });
    const client = track(
      createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(expiredSessionStorage()), adapter: server.adapter }),
    );

    const pending = Promise.all([client.sessions.list(), client.sessions.list(), client.sessions.list()]);
    await new Promise((r) => setTimeout(r, 10));
    release();
    await pending;

    expect(server.count("POST", "/v1/auth/refresh")).toBe(1);
    for (const call of server.calls.filter((c) => c.url === "/v1/sessions")) {
      expect(call.headers.get("Authorization")).toBe("Bearer access-2");
    }
  });

  it("falls back to refresh-and-retry on ACCESS_TOKEN_EXPIRED, once for parallel requests", async () => {
    let refreshed = false;
    const server = fakeServer((req) => {
      if (req.url === "/v1/auth/refresh") {
        refreshed = true;
        return ok(sessionPayload(2));
      }
      // Server clock says the token is expired although the client thought it was valid
      if (req.headers.get("Authorization") === "Bearer access-1") return fail(401, "ACCESS_TOKEN_EXPIRED");
      return ok({ user: testUser });
    });
    const client = track(
      createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(validSessionStorage()), adapter: server.adapter }),
    );

    const users = await Promise.all([client.users.me(), client.users.me(), client.users.me()]);

    expect(refreshed).toBe(true);
    expect(users).toHaveLength(3);
    expect(server.count("POST", "/v1/auth/refresh")).toBe(1);
  });

  it("ends the session when the refresh token is refused", async () => {
    const storage = expiredSessionStorage();
    const server = fakeServer((req) =>
      req.url === "/v1/auth/refresh" ? fail(401, "INVALID_REFRESH_TOKEN") : fail(401, "UNAUTHENTICATED"),
    );
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(storage), adapter: server.adapter }));
    const ended = vi.fn();
    client.on("sessionEnded", ended);

    await client.init();

    expect(client.getState().status).toBe("unauthenticated");
    expect(ended).toHaveBeenCalledWith({ reason: "expired" });
    expect(await storage.getItem("swg.session")).toBeNull();
  });

  it("keeps the session when the refresh fails offline", async () => {
    const storage = expiredSessionStorage();
    const server = fakeServer(() => "network-error");
    const client = track(
      createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(storage), adapter: server.adapter, maxNetworkRetries: 0 }),
    );

    await client.init();

    expect(client.getState()).toEqual({ status: "authenticated", user: testUser });
    expect(await storage.getItem("swg.session")).not.toBeNull();
  });

  it("schedules the refresh before expiry", async () => {
    vi.useFakeTimers();
    const server = fakeServer((req) =>
      req.url === "/v1/auth/refresh" ? ok(sessionPayload(2, { expiresInSeconds: 900 })) : ok(sessionPayload(1, { expiresInSeconds: 120 })),
    );
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(), adapter: server.adapter }));

    await client.auth.verifyLoginCode({ email: "a@example.com", code: "123456" });
    expect(server.count("POST", "/v1/auth/refresh")).toBe(0);

    // 120 s token, refreshed 60 s before expiry
    await vi.advanceTimersByTimeAsync(59_000);
    expect(server.count("POST", "/v1/auth/refresh")).toBe(0);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(server.count("POST", "/v1/auth/refresh")).toBe(1);
  });
});

describe("web client", () => {
  it("uses cookies: no Authorization header, credentials on, empty refresh body", async () => {
    const storage = createMemoryStorage();
    const server = fakeServer((req) => {
      if (req.url === "/v1/auth/verify-email") return ok(sessionPayload(1, { withTokens: false }));
      if (req.url === "/v1/auth/refresh") return ok(sessionPayload(2, { withTokens: false }));
      return ok({ user: testUser });
    });
    const client = track(createClient({ baseUrl: BASE, app: "seller", platform: webPlatform(storage), adapter: server.adapter }));

    await client.auth.verifyEmail({ email: "s@example.com", code: "123456" });
    await client.auth.refresh();
    await client.users.me();

    for (const call of server.calls) {
      expect(call.headers.get("X-Client-Type")).toBe("web");
      expect(call.headers.get("Authorization")).toBeFalsy();
      expect(call.headers.get("X-App-Platform")).toBeFalsy();
      expect(call.config.withCredentials).toBe(true);
    }
    expect(server.calls[1]!.data ?? {}).toEqual({});
    // No token ever reaches web storage
    const saved = JSON.parse((await storage.getItem("swg.session"))!);
    expect(saved).toMatchObject({ accessToken: null, refreshToken: null });
  });
});

describe("errors and events", () => {
  it("rejects with ApiError carrying the server code, message and request ID", async () => {
    const server = fakeServer(() => fail(400, "INVALID_CODE"));
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(), adapter: server.adapter }));

    const error = await client.auth.verifyLoginCode({ email: "a@example.com", code: "000000" }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: "INVALID_CODE", message: "msg INVALID_CODE", requestId: "req-1" });
  });

  it("emits accountBlocked with the reason", async () => {
    const server = fakeServer(() => fail(403, "ACCOUNT_SUSPENDED", { details: { reason: "Fraude" } }));
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(), adapter: server.adapter }));
    const blocked = vi.fn();
    client.on("accountBlocked", blocked);

    await client.auth.verifyLoginCode({ email: "a@example.com", code: "123456" }).catch(() => {});

    expect(blocked).toHaveBeenCalledWith({ code: "ACCOUNT_SUSPENDED", reason: "Fraude" });
  });

  it("emits updateRequired and updateAvailable", async () => {
    const server = fakeServer((req) =>
      req.url === "/health"
        ? { status: 200, data: { success: true, data: { status: "ok" } }, headers: { "x-app-update-available": "1.5.0" } }
        : fail(426, "APP_UPDATE_REQUIRED", { details: { storeUrl: "https://play.example", minVersion: "1.3.0", latestVersion: "1.5.0" } }),
    );
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(), adapter: server.adapter }));
    const required = vi.fn();
    const available = vi.fn();
    client.on("updateRequired", required);
    client.on("updateAvailable", available);

    await client.health.check();
    await client.auth.requestLoginCode({ email: "a@example.com" }).catch(() => {});

    expect(available).toHaveBeenCalledWith({ latestVersion: "1.5.0" });
    expect(required).toHaveBeenCalledWith(expect.objectContaining({ code: "APP_UPDATE_REQUIRED", minVersion: "1.3.0" }));
  });

  it("maps a lost connection to NETWORK_ERROR and retries GETs", async () => {
    let attempts = 0;
    const server = fakeServer(() => {
      attempts += 1;
      return attempts === 1 ? "network-error" : ok({ status: "ok" });
    });
    const client = track(
      createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(), adapter: server.adapter, maxNetworkRetries: 1 }),
    );

    await expect(client.health.check()).resolves.toEqual({ status: "ok" });
    expect(attempts).toBe(2);
  });

  it("never retries a POST that got no answer", async () => {
    const server = fakeServer(() => "network-error");
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(), adapter: server.adapter }));

    const error = await client.auth.requestLoginCode({ email: "a@example.com" }).catch((e) => e);

    expect(error).toMatchObject({ code: "NETWORK_ERROR", status: 0, isNetworkError: true });
    expect(server.calls).toHaveLength(1);
  });
});

describe("init and logout", () => {
  it("is unauthenticated without a saved session, with no request", async () => {
    const server = fakeServer(() => ok({}));
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(), adapter: server.adapter }));

    await expect(client.init()).resolves.toEqual({ status: "unauthenticated", user: null });
    expect(server.calls).toHaveLength(0);
  });

  it("logs out locally even when the server call fails", async () => {
    const storage = validSessionStorage();
    const server = fakeServer(() => "network-error");
    const client = track(createClient({ baseUrl: BASE, app: "buyer", platform: mobilePlatform(storage), adapter: server.adapter }));
    const ended = vi.fn();
    client.on("sessionEnded", ended);

    await client.auth.logout();

    expect(client.getState().status).toBe("unauthenticated");
    expect(await storage.getItem("swg.session")).toBeNull();
    expect(ended).toHaveBeenCalledWith({ reason: "logout" });
  });
});
