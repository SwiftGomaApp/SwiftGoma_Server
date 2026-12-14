import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { createMemoryStorage, type ClientPlatform, type KeyValueStorage } from "../src/index";
import type { SessionPayload, User } from "../src/core/types";

export interface FakeRequest {
  method: string;
  url: string;
  headers: AxiosHeaders;
  data: Record<string, unknown> | undefined;
  config: InternalAxiosRequestConfig;
}

export type FakeReply =
  | { status: number; data?: unknown; headers?: Record<string, string> }
  | "network-error";

/** An axios adapter answering from `handler`, recording every request. */
export function fakeServer(handler: (req: FakeRequest) => FakeReply | Promise<FakeReply>) {
  const calls: FakeRequest[] = [];

  const adapter: AxiosAdapter = async (config) => {
    const req: FakeRequest = {
      method: (config.method ?? "get").toUpperCase(),
      url: config.url ?? "",
      headers: AxiosHeaders.from(config.headers),
      data: typeof config.data === "string" && config.data ? JSON.parse(config.data) : undefined,
      config,
    };
    calls.push(req);

    const reply = await handler(req);
    if (reply === "network-error") {
      throw new AxiosError("Network Error", "ERR_NETWORK", config);
    }

    const response: AxiosResponse = {
      data: reply.data ?? "",
      status: reply.status,
      statusText: "",
      headers: reply.headers ?? {},
      config,
      request: {},
    };
    const validate = config.validateStatus ?? ((s: number) => s >= 200 && s < 300);
    if (!validate(reply.status)) {
      throw new AxiosError(`Request failed with status ${reply.status}`, "ERR_BAD_RESPONSE", config, {}, response);
    }
    return response;
  };

  return {
    adapter,
    calls,
    count: (method: string, url: string) => calls.filter((c) => c.method === method && c.url === url).length,
  };
}

export const testUser: User = {
  id: "u1",
  name: "Test User",
  email: "test@example.com",
  emailVerified: true,
  role: "buyer",
  status: "active",
  statusReason: null,
  dateOfBirth: "1995-06-15",
  avatarUrl: null,
  profileCompleted: true,
  twoFactorEnabled: false,
  createdAt: "2026-12-01T00:00:00.000Z",
};

export function sessionPayload(n: number, { expiresInSeconds = 900, withTokens = true } = {}): SessionPayload {
  const now = Date.now();
  return {
    user: testUser,
    session: {
      id: "0193a6f2-7c4e-7d21-9b1a-3f5e8c2d4a10",
      accessTokenExpiresAt: new Date(now + expiresInSeconds * 1000).toISOString(),
      refreshTokenExpiresAt: new Date(now + 30 * 86_400_000).toISOString(),
      accessTokenExpiresIn: expiresInSeconds,
    },
    ...(withTokens
      ? { tokens: { tokenType: "Bearer" as const, accessToken: `access-${n}`, refreshToken: `refresh-${n}` } }
      : {}),
  };
}

export function ok(data: unknown, status = 200): FakeReply {
  return { status, data: { success: true, data } };
}

export function fail(status: number, code: string, extra: Record<string, unknown> = {}): FakeReply {
  return { status, data: { success: false, error: { code, message: `msg ${code}`, requestId: "req-1", ...extra } } };
}

export function mobilePlatform(storage: KeyValueStorage = createMemoryStorage()): ClientPlatform {
  return {
    clientType: "mobile",
    appPlatform: "android",
    appVersion: "1.2.0",
    storage,
    withCredentials: false,
    getDeviceName: () => "Test phone",
  };
}

export function webPlatform(storage: KeyValueStorage = createMemoryStorage()): ClientPlatform {
  return {
    clientType: "web",
    appPlatform: "web",
    appVersion: null,
    storage,
    withCredentials: true,
    getDeviceName: () => "Chrome sur Windows",
  };
}

/** A saved mobile session whose access token is already expired */
export function expiredSessionStorage(): KeyValueStorage {
  const now = Date.now();
  return createMemoryStorage({
    "swg.session": JSON.stringify({
      sessionId: "0193a6f2-7c4e-7d21-9b1a-3f5e8c2d4a10",
      accessToken: "access-1",
      refreshToken: "refresh-1",
      accessExpiresAt: now - 1_000,
      accessTtlMs: 900_000,
      refreshExpiresAt: now + 86_400_000,
      refreshedAt: now - 901_000,
    }),
    "swg.user": JSON.stringify(testUser),
  });
}

/** A saved mobile session whose access token is still valid */
export function validSessionStorage(): KeyValueStorage {
  const now = Date.now();
  return createMemoryStorage({
    "swg.session": JSON.stringify({
      sessionId: "0193a6f2-7c4e-7d21-9b1a-3f5e8c2d4a10",
      accessToken: "access-1",
      refreshToken: "refresh-1",
      accessExpiresAt: now + 600_000,
      accessTtlMs: 900_000,
      refreshExpiresAt: now + 86_400_000,
      refreshedAt: now - 300_000,
    }),
    "swg.user": JSON.stringify(testUser),
  });
}
