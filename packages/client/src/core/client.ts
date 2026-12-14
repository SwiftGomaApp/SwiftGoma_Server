import axios, {
  type AxiosAdapter,
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { createApi, type SwiftGomaApi } from "./api";
import { ApiError, toApiError } from "./errors";
import { createEmitter, type Unsubscribe } from "./events";
import { generateDeviceId, type BroadcastMessage, type ClientPlatform } from "./platform";
import type {
  ApiEnvelope,
  AuthState,
  ClientApp,
  ClientEvents,
  DeviceInfo,
  SessionEndReason,
  SessionPayload,
  User,
} from "./types";

export interface CreateClientOptions {
  /** API origin, e.g. "https://api.swiftgoma.com" (no /api suffix) */
  baseUrl: string;
  /** Which SwiftGoma app this is; sent at sign-up and login */
  app: ClientApp;
  platform: ClientPlatform;
  /** Per-request timeout. Default 20 s (slow mobile networks). */
  timeoutMs?: number;
  /** Refresh this long before the access token expires. Default 60 s. */
  refreshBeforeExpiryMs?: number;
  /** Retries of GET requests that got no answer. Default 2. */
  maxNetworkRetries?: number;
  /** Prefix of the storage keys. Default "swg". */
  storagePrefix?: string;
  /** Custom axios adapter (tests) */
  adapter?: AxiosAdapter;
}

export interface SwiftGomaClient extends SwiftGomaApi {
  /**
   * Restores the saved session (once; later calls return the same promise).
   * Call it at app start; SwiftGomaProvider does it for you.
   */
  init(): Promise<AuthState>;
  getState(): AuthState;
  /** For useSyncExternalStore: called on every auth state change */
  subscribe(listener: () => void): Unsubscribe;
  on<K extends keyof ClientEvents>(event: K, handler: (payload: ClientEvents[K]) => void): Unsubscribe;
  /** Axios instance with headers, auth and refresh already wired: for endpoints not wrapped yet */
  readonly http: AxiosInstance;
  /** Stops timers and listeners (tests, hot reload) */
  dispose(): void;
}

/** Saved between app launches. On the web it holds no tokens (they are HttpOnly cookies). */
interface StoredSession {
  sessionId: string;
  accessToken: string | null;
  refreshToken: string | null;
  /** Local clock, ms */
  accessExpiresAt: number;
  accessTtlMs: number;
  refreshExpiresAt: number;
  /** Local clock, ms: lets other tabs (and late 401s) see a refresh already happened */
  refreshedAt: number;
}

interface RequestMeta {
  auth: boolean;
  startedAt: number;
  retriedAfterRefresh: boolean;
  networkRetries: number;
}

type MetaConfig = InternalAxiosRequestConfig & { swg?: RequestMeta };

export interface RequestOptions extends AxiosRequestConfig {
  /** false for endpoints that need no session (login, register, ...). Default true. */
  withSession?: boolean;
}

const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_REFRESH_BEFORE_MS = 60_000;
const DEFAULT_NETWORK_RETRIES = 2;
/** After a failed background refresh (offline), try again in */
const REFRESH_RETRY_MS = 30_000;
/** setTimeout overflows above ~24.8 days */
const MAX_TIMER_MS = 2_147_483_647;
const REFRESH_LOCK = "swiftgoma-auth-refresh";
const IDEMPOTENT = new Set(["get", "head", "options"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseStoredSession(raw: string | null): StoredSession | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<StoredSession>;
    if (
      typeof value.sessionId === "string" &&
      typeof value.accessExpiresAt === "number" &&
      typeof value.refreshExpiresAt === "number"
    ) {
      return {
        sessionId: value.sessionId,
        accessToken: value.accessToken ?? null,
        refreshToken: value.refreshToken ?? null,
        accessExpiresAt: value.accessExpiresAt,
        accessTtlMs: value.accessTtlMs ?? 15 * 60_000,
        refreshExpiresAt: value.refreshExpiresAt,
        refreshedAt: value.refreshedAt ?? 0,
      };
    }
  } catch {
    // corrupted entry: treat as logged out
  }
  return null;
}

export function createClient(options: CreateClientOptions): SwiftGomaClient {
  const { platform, app } = options;
  const isMobile = platform.clientType === "mobile";
  const refreshBeforeMs = options.refreshBeforeExpiryMs ?? DEFAULT_REFRESH_BEFORE_MS;
  const maxNetworkRetries = options.maxNetworkRetries ?? DEFAULT_NETWORK_RETRIES;
  const prefix = options.storagePrefix ?? "swg";
  const KEYS = {
    session: `${prefix}.session`,
    user: `${prefix}.user`,
    deviceId: `${prefix}.deviceId`,
  };

  if (isMobile && !platform.appVersion) {
    throw new Error(
      "@swiftgomaapp/client: appVersion is required on mobile (the server refuses mobile requests without X-App-Version)",
    );
  }

  const events = createEmitter<ClientEvents>();
  const listeners = new Set<() => void>();
  const cleanups: Unsubscribe[] = [];

  let state: AuthState = { status: "idle", user: null };
  let session: StoredSession | null = null;
  let sessionLoaded = false;
  let refreshing: Promise<boolean> | null = null;
  let initPromise: Promise<AuthState> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let deviceIdPromise: Promise<string> | null = null;
  let currentDeviceServerId: string | null = null;
  let lastUpdateNotice: string | null = null;
  let disposed = false;

  // ---------- storage (never throws: SecureStore can fail on some devices) ----------

  async function storageGet(key: string): Promise<string | null> {
    try {
      return await platform.storage.getItem(key);
    } catch {
      return null;
    }
  }

  async function storageSet(key: string, value: string): Promise<void> {
    try {
      await platform.storage.setItem(key, value);
    } catch (error) {
      console.warn(`[swiftgoma] could not save "${key}"`, error);
    }
  }

  async function storageRemove(key: string): Promise<void> {
    try {
      await platform.storage.removeItem(key);
    } catch {
      // nothing to do
    }
  }

  async function loadSession(force = false): Promise<StoredSession | null> {
    if (sessionLoaded && !force) return session;
    session = parseStoredSession(await storageGet(KEYS.session));
    sessionLoaded = true;
    return session;
  }

  async function loadCachedUser(): Promise<User | null> {
    const raw = await storageGet(KEYS.user);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  }

  // ---------- state ----------

  function setState(next: AuthState): void {
    if (next.status === state.status && next.user === state.user) return;
    state = next;
    for (const listener of [...listeners]) listener();
    events.emit("authChange", state);
  }

  async function updateUser(user: User): Promise<void> {
    if (!session) return;
    await storageSet(KEYS.user, JSON.stringify(user));
    setState({ status: "authenticated", user });
  }

  // ---------- refresh timing ----------

  /** Never more than half the token lifetime, so a short TTL cannot cause a refresh loop */
  function refreshMargin(s: StoredSession): number {
    return Math.min(refreshBeforeMs, s.accessTtlMs / 2);
  }

  function accessExpiring(s: StoredSession): boolean {
    return Date.now() >= s.accessExpiresAt - refreshMargin(s);
  }

  function clearTimer(): void {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  function schedule(delayOverride?: number): void {
    clearTimer();
    if (!session || disposed) return;
    const delay =
      delayOverride ?? Math.max(0, session.accessExpiresAt - refreshMargin(session) - Date.now());
    timer = setTimeout(() => {
      timer = null;
      refresh().catch(() => schedule(REFRESH_RETRY_MS));
    }, Math.min(delay, MAX_TIMER_MS));
  }

  // ---------- session lifecycle ----------

  async function applySession(payload: SessionPayload, { announce }: { announce: boolean }): Promise<void> {
    if (isMobile && !payload.tokens) {
      throw new ApiError({
        status: 0,
        code: "UNKNOWN_ERROR",
        message: "Réponse de connexion invalide (jetons manquants).",
      });
    }

    const now = Date.now();
    const serverAccess = Date.parse(payload.session.accessTokenExpiresAt);
    const serverRefresh = Date.parse(payload.session.refreshTokenExpiresAt);
    // Relative lifetimes when the server sends them: immune to a wrong device clock
    const accessTtlMs =
      typeof payload.session.accessTokenExpiresIn === "number"
        ? payload.session.accessTokenExpiresIn * 1000
        : Math.max(0, serverAccess - now);
    const accessExpiresAt = now + accessTtlMs;

    session = {
      sessionId: payload.session.id,
      accessToken: payload.tokens?.accessToken ?? null,
      refreshToken: payload.tokens?.refreshToken ?? null,
      accessExpiresAt,
      accessTtlMs,
      refreshExpiresAt: accessExpiresAt + (serverRefresh - serverAccess),
      refreshedAt: now,
    };
    sessionLoaded = true;

    await storageSet(KEYS.session, JSON.stringify(session));
    await storageSet(KEYS.user, JSON.stringify(payload.user));
    setState({ status: "authenticated", user: payload.user });
    schedule();
    if (announce) platform.broadcast?.post({ type: "loggedIn" });
  }

  async function endSession(reason: SessionEndReason, { broadcast = true } = {}): Promise<void> {
    const wasSignedIn = session !== null || state.status === "authenticated";
    clearTimer();
    session = null;
    sessionLoaded = true;
    currentDeviceServerId = null;
    await storageRemove(KEYS.session);
    await storageRemove(KEYS.user);
    setState({ status: "unauthenticated", user: null });
    if (broadcast && wasSignedIn) platform.broadcast?.post({ type: "loggedOut" });
    if (wasSignedIn) events.emit("sessionEnded", { reason });
  }

  // ---------- http ----------

  const baseURL = `${options.baseUrl.replace(/\/+$/, "")}/api`;
  const axiosConfig: AxiosRequestConfig = {
    baseURL,
    timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    withCredentials: platform.withCredentials,
    headers: { Accept: "application/json" },
    ...(options.adapter ? { adapter: options.adapter } : {}),
  };

  const http = axios.create(axiosConfig);
  /** Only for POST /auth/refresh: no auth interceptors, so a refresh never waits on itself */
  const refreshHttp = axios.create(axiosConfig);

  function applyBaseHeaders(config: InternalAxiosRequestConfig): void {
    config.headers.set("X-Client-Type", platform.clientType);
    if (platform.appPlatform !== "web") {
      config.headers.set("X-App-Platform", platform.appPlatform);
      if (platform.appVersion) config.headers.set("X-App-Version", platform.appVersion);
    }
  }

  function noticeUpdateHeader(response: AxiosResponse | undefined): void {
    const latest = response?.headers?.["x-app-update-available"];
    if (typeof latest === "string" && latest && latest !== lastUpdateNotice) {
      lastUpdateNotice = latest;
      events.emit("updateAvailable", { latestVersion: latest });
    }
  }

  function emitErrorEvents(error: ApiError): void {
    const details = (error.details ?? {}) as Record<string, unknown>;
    const str = (v: unknown): string | null => (typeof v === "string" ? v : null);

    // ApiErrorCode accepts any string, so `===` does not narrow it: compare to the literals
    if (error.code === "ACCOUNT_SUSPENDED" || error.code === "ACCOUNT_BANNED") {
      events.emit("accountBlocked", {
        code: error.code === "ACCOUNT_BANNED" ? "ACCOUNT_BANNED" : "ACCOUNT_SUSPENDED",
        reason: str(details.reason),
      });
    } else if (error.code === "APP_UPDATE_REQUIRED" || error.code === "API_VERSION_SUNSET") {
      events.emit("updateRequired", {
        code: error.code === "API_VERSION_SUNSET" ? "API_VERSION_SUNSET" : "APP_UPDATE_REQUIRED",
        storeUrl: str(details.storeUrl),
        minVersion: str(details.minVersion),
        latestVersion: str(details.latestVersion),
      });
    } else if (error.code === "REAUTH_REQUIRED") {
      events.emit("reauthRequired", { requestId: error.requestId });
    }
  }

  refreshHttp.interceptors.request.use((config) => {
    applyBaseHeaders(config);
    return config;
  });

  http.interceptors.request.use(async (config) => {
    const c = config as MetaConfig;
    applyBaseHeaders(c);
    const meta: RequestMeta = (c.swg ??= {
      auth: true,
      startedAt: 0,
      retriedAfterRefresh: false,
      networkRetries: 0,
    });
    meta.startedAt = Date.now();

    if (meta.auth) {
      const current = await loadSession();
      // Refresh before the token expires: the request then never fails with 401
      if (current && accessExpiring(current)) {
        await refresh().catch(() => false);
      }
      if (isMobile && session?.accessToken) {
        c.headers.set("Authorization", `Bearer ${session.accessToken}`);
      }
    }
    return c;
  });

  http.interceptors.response.use(
    (response) => {
      noticeUpdateHeader(response);
      return response;
    },
    async (error: unknown) => {
      const apiError = toApiError(error);
      const config = axios.isAxiosError(error) ? (error.config as MetaConfig | undefined) : undefined;
      if (axios.isAxiosError(error)) noticeUpdateHeader(error.response);
      const meta = config?.swg;

      if (config && meta) {
        // Fallback when the proactive refresh did not happen (app asleep, clock jump)
        if (meta.auth && apiError.code === "ACCESS_TOKEN_EXPIRED" && !meta.retriedAfterRefresh) {
          meta.retriedAfterRefresh = true;
          const refreshed = await refresh({ unlessRefreshedSince: meta.startedAt }).catch(() => false);
          if (refreshed) return http.request(config);
        }

        if (
          apiError.isNetworkError &&
          IDEMPOTENT.has((config.method ?? "get").toLowerCase()) &&
          meta.networkRetries < maxNetworkRetries
        ) {
          meta.networkRetries += 1;
          await sleep(500 * 2 ** (meta.networkRetries - 1));
          return http.request(config);
        }

        if (
          meta.auth &&
          apiError.status === 401 &&
          (apiError.code === "UNAUTHENTICATED" || apiError.code === "ACCESS_TOKEN_EXPIRED") &&
          session
        ) {
          await endSession("expired");
        }
      }

      emitErrorEvents(apiError);
      throw apiError;
    },
  );

  async function request<T>({ withSession = true, ...config }: RequestOptions): Promise<T> {
    const meta: RequestMeta = { auth: withSession, startedAt: 0, retriedAfterRefresh: false, networkRetries: 0 };
    const response = await http.request<ApiEnvelope<T>>({ ...config, swg: meta } as AxiosRequestConfig);
    if (response.status === 204 || !response.data) return undefined as T;
    return response.data.data;
  }

  // ---------- refresh (single flight, and one tab at a time on the web) ----------

  function refresh(opts: { unlessRefreshedSince?: number; force?: boolean } = {}): Promise<boolean> {
    if (refreshing) return refreshing;

    const task = async (): Promise<boolean> => {
      // Re-read: another tab may have refreshed while we waited for the lock
      const current = await loadSession(true);
      if (!current) return false;
      if (current.refreshExpiresAt <= Date.now()) {
        await endSession("expired");
        return false;
      }

      const alreadyRefreshed =
        opts.unlessRefreshedSince !== undefined
          ? current.refreshedAt > opts.unlessRefreshedSince
          : !opts.force && !accessExpiring(current);
      if (alreadyRefreshed) {
        schedule();
        return true;
      }

      let response: AxiosResponse<ApiEnvelope<SessionPayload>>;
      try {
        response = await refreshHttp.post<ApiEnvelope<SessionPayload>>(
          "/v1/auth/refresh",
          isMobile ? { refreshToken: current.refreshToken } : {},
        );
      } catch (error) {
        const apiError = toApiError(error);
        if (apiError.status === 401) {
          await endSession("expired");
          return false;
        }
        throw apiError; // offline: keep the session, try again later
      }

      noticeUpdateHeader(response);
      await applySession(response.data.data, { announce: false });
      platform.broadcast?.post({ type: "refreshed" });
      return true;
    };

    const run = platform.runExclusive ? platform.runExclusive(REFRESH_LOCK, task) : task();
    refreshing = run.finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  // ---------- device ----------

  async function getDeviceId(): Promise<string> {
    deviceIdPromise ??= (async () => {
      const saved = await storageGet(KEYS.deviceId);
      if (saved && saved.length >= 8 && saved.length <= 128) return saved;
      const id = generateDeviceId();
      await storageSet(KEYS.deviceId, id);
      return id;
    })();
    return deviceIdPromise;
  }

  async function deviceInfo(): Promise<DeviceInfo> {
    const name = (platform.getDeviceName() || "").trim().slice(0, 100) || "Appareil";
    return {
      id: await getDeviceId(),
      name,
      platform: platform.appPlatform,
      ...(platform.appVersion ? { appVersion: platform.appVersion.slice(0, 32) } : {}),
    };
  }

  // ---------- API ----------

  const api = createApi({
    app,
    request,
    applySession,
    endSession,
    deviceInfo,
    updateUser,
    refresh: () => refresh({ force: true }),
    hasSession: async () => (await loadSession()) !== null,
    getSessionId: () => session?.sessionId ?? null,
    getCurrentDeviceId: () => currentDeviceServerId,
    setCurrentDeviceId: (id) => {
      currentDeviceServerId = id;
    },
  });

  // ---------- init ----------

  function init(): Promise<AuthState> {
    initPromise ??= (async () => {
      setState({ status: "loading", user: state.user });
      const current = await loadSession(true);

      if (!current || current.refreshExpiresAt <= Date.now()) {
        if (current) await endSession("expired", { broadcast: false });
        else setState({ status: "unauthenticated", user: null });
        return state;
      }

      // Show the cached profile at once (works offline), then confirm with the server
      const cached = await loadCachedUser();
      if (cached) setState({ status: "authenticated", user: cached });
      schedule();

      try {
        await api.users.me();
      } catch {
        // Ended session: endSession already set "unauthenticated".
        // Offline or server error: keep the saved session (user may stay null).
        if (state.status === "loading") {
          setState(session ? { status: "authenticated", user: cached } : { status: "unauthenticated", user: null });
        }
      }
      return state;
    })();
    return initPromise;
  }

  // ---------- cross-tab and foreground ----------

  if (platform.broadcast) {
    cleanups.push(
      platform.broadcast.subscribe((message: BroadcastMessage) => {
        if (message.type === "refreshed") {
          void loadSession(true).then(() => schedule());
        } else if (message.type === "loggedOut") {
          void endSession("remote", { broadcast: false });
        } else if (message.type === "loggedIn") {
          initPromise = null;
          void init();
        }
      }),
    );
  }

  if (platform.onForeground) {
    cleanups.push(
      platform.onForeground(() => {
        if (session && accessExpiring(session)) {
          refresh().catch(() => schedule(REFRESH_RETRY_MS));
        }
      }),
    );
  }

  return {
    ...api,
    http,
    init,
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    on: (event, handler) => events.on(event, handler),
    dispose() {
      disposed = true;
      clearTimer();
      for (const cleanup of cleanups.splice(0)) cleanup();
      listeners.clear();
      events.clear();
    },
  };
}
