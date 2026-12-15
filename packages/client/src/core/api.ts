import type { RequestOptions } from "./client";
import type {
  ActiveSession,
  AppVersionCheck,
  ClientApp,
  CodeInput,
  Device,
  DeviceInfo,
  EmailInput,
  HealthStatus,
  LoginResult,
  MessageResult,
  RegisterInput,
  SessionEndReason,
  SessionPayload,
  User,
  PasswordLoginInput,
  ResetPasswordInput,
} from "./types";

/** What the endpoint wrappers need from the client core */
export interface ApiContext {
  app: ClientApp;
  request<T>(options: RequestOptions): Promise<T>;
  applySession(payload: SessionPayload, options: { announce: boolean }): Promise<void>;
  endSession(reason: SessionEndReason): Promise<void>;
  deviceInfo(): Promise<DeviceInfo>;
  updateUser(user: User): Promise<void>;
  refresh(): Promise<boolean>;
  /** Loads the saved session first, so it works before init() */
  hasSession(): Promise<boolean>;
  getSessionId(): string | null;
  getCurrentDeviceId(): string | null;
  setCurrentDeviceId(id: string | null): void;
}

export interface SwiftGomaApi {
  health: {
    /** GET /api/health. Resolves for "ok" and "degraded" (503) alike. */
    check(): Promise<HealthStatus>;
  };
  app: {
    /** GET /api/app/version: is this mobile app version still accepted? */
    checkVersion(params: { platform: "android" | "ios"; version: string }): Promise<AppVersionCheck>;
  };
  auth: {
    /** Creates a pending account and emails a 6-digit code. Same answer whether the email is taken or not. */
    register(input: RegisterInput): Promise<MessageResult>;
    resendVerificationCode(input: EmailInput): Promise<MessageResult>;
    /** Confirms the email with the code and logs the user in on this device */
    verifyEmail(input: CodeInput): Promise<LoginResult>;
    /** Emails a login code (same answer whether the account exists or not) */
    requestLoginCode(input: EmailInput): Promise<MessageResult>;
    /** Logs in with the emailed code */
    verifyLoginCode(input: CodeInput): Promise<LoginResult>;
    /** Logs in with a password. PASSWORD_LOGIN_LOCKED after 5 failures: offer the email code. */
    loginWithPassword(input: PasswordLoginInput): Promise<LoginResult>;
    /** Emails a reset code (same answer whether the account exists or not) */
    requestPasswordReset(input: EmailInput): Promise<MessageResult>;
    /** Sets a new password and signs out every device: go to the login screen next */
    resetPassword(input: ResetPasswordInput): Promise<void>;
    /** Forces a token refresh now (normally automatic). Resolves false if the session is over. */
    refresh(): Promise<boolean>;
    /** Logs out this device. Always clears the local session, even offline. */
    logout(): Promise<void>;
    /** "Ce n'était pas moi": the token comes from the #token=... part of the email link */
    reportNotMe(input: { token: string }): Promise<MessageResult>;
  };
  users: {
    /** The logged-in user (also refreshes the cached profile) */
    me(): Promise<User>;
    /** Sets or changes the password and signs out the other devices. Needs a login < 10 min (else REAUTH_REQUIRED). */
    setPassword(newPassword: string): Promise<void>;
  };
  sessions: {
    list(): Promise<ActiveSession[]>;
    /** Signs out one session; signing out the current one logs this device out */
    revoke(sessionId: string): Promise<void>;
    /** Signs out every other session. Resolves with how many were signed out. */
    revokeOthers(): Promise<number>;
    /** Signs out everywhere, here included. Needs a login < 10 min (else REAUTH_REQUIRED). */
    revokeAll(): Promise<void>;
  };
  devices: {
    list(): Promise<Device[]>;
    rename(deviceId: string, name: string): Promise<Device>;
    /** Forgets a device and signs it out */
    remove(deviceId: string): Promise<void>;
  };
}

function encode(id: string): string {
  return encodeURIComponent(id);
}

export function createApi(ctx: ApiContext): SwiftGomaApi {
  async function login(url: string, credentials: CodeInput | PasswordLoginInput): Promise<LoginResult> {
    const payload = await ctx.request<SessionPayload>({
      method: "POST",
      url,
      data: { ...credentials, app: ctx.app, device: await ctx.deviceInfo() },
      withSession: false,
    });
    await ctx.applySession(payload, { announce: true });
    return { user: payload.user, session: payload.session };
  }

  return {
    health: {
      check: () =>
        ctx.request<HealthStatus>({
          method: "GET",
          url: "/health",
          withSession: false,
          // 503 = degraded, still a valid health report
          validateStatus: (status) => status === 200 || status === 503,
        }),
    },

    app: {
      checkVersion: (params) =>
        ctx.request<AppVersionCheck>({ method: "GET", url: "/app/version", params, withSession: false }),
    },

    auth: {
      register: (input) =>
        ctx.request<MessageResult>({
          method: "POST",
          url: "/v1/auth/register",
          data: { ...input, app: ctx.app },
          withSession: false,
        }),

      resendVerificationCode: (input) =>
        ctx.request<MessageResult>({
          method: "POST",
          url: "/v1/auth/verify-email/resend",
          data: { email: input.email },
          withSession: false,
        }),

      verifyEmail: (input) => login("/v1/auth/verify-email", input),

      requestLoginCode: (input) =>
        ctx.request<MessageResult>({
          method: "POST",
          url: "/v1/auth/login/email-code",
          data: { email: input.email },
          withSession: false,
        }),

      verifyLoginCode: (input) => login("/v1/auth/login/email-code/verify", input),

      loginWithPassword: (input) => login("/v1/auth/login/password", input),

      requestPasswordReset: (input) =>
        ctx.request<MessageResult>({
          method: "POST",
          url: "/v1/auth/password/forgot",
          data: { email: input.email },
          withSession: false,
        }),

      resetPassword: (input) =>
        ctx.request<void>({
          method: "POST",
          url: "/v1/auth/password/reset",
          data: { email: input.email, code: input.code, newPassword: input.newPassword },
          withSession: false,
        }),

      refresh: () => ctx.refresh(),

      async logout() {
        try {
          if (await ctx.hasSession()) await ctx.request<void>({ method: "POST", url: "/v1/auth/logout" });
        } catch {
          // Already revoked, or offline: the local session is cleared anyway
        } finally {
          await ctx.endSession("logout");
        }
      },

      async reportNotMe(input) {
        const result = await ctx.request<MessageResult>({
          method: "POST",
          url: "/v1/auth/not-me",
          data: { token: input.token },
          withSession: false,
        });
        // Every session of the account was revoked, this one included
        if (await ctx.hasSession()) await ctx.endSession("locked");
        return result;
      },
    },

    users: {
      async me() {
        const { user } = await ctx.request<{ user: User }>({ method: "GET", url: "/v1/users/me" });
        await ctx.updateUser(user);
        return user;
      },

      setPassword: (newPassword) =>
        ctx.request<void>({ method: "PUT", url: "/v1/users/me/password", data: { newPassword } }),
    },

    sessions: {
      async list() {
        const { sessions } = await ctx.request<{ sessions: ActiveSession[] }>({ method: "GET", url: "/v1/sessions" });
        const current = sessions.find((s) => s.current);
        if (current?.device) ctx.setCurrentDeviceId(current.device.id);
        return sessions;
      },

      async revoke(sessionId) {
        await ctx.request<void>({ method: "DELETE", url: `/v1/sessions/${encode(sessionId)}` });
        if (sessionId === ctx.getSessionId()) await ctx.endSession("logout");
      },

      async revokeOthers() {
        const { revoked } = await ctx.request<{ revoked: number }>({
          method: "POST",
          url: "/v1/sessions/revoke-others",
        });
        return revoked;
      },

      async revokeAll() {
        await ctx.request<void>({ method: "POST", url: "/v1/sessions/revoke-all" });
        await ctx.endSession("logout");
      },
    },

    devices: {
      async list() {
        const { devices } = await ctx.request<{ devices: Device[] }>({ method: "GET", url: "/v1/devices" });
        const current = devices.find((d) => d.current);
        if (current) ctx.setCurrentDeviceId(current.id);
        return devices;
      },

      async rename(deviceId, name) {
        const { device } = await ctx.request<{ device: Device }>({
          method: "PATCH",
          url: `/v1/devices/${encode(deviceId)}`,
          data: { name },
        });
        return device;
      },

      async remove(deviceId) {
        await ctx.request<void>({ method: "DELETE", url: `/v1/devices/${encode(deviceId)}` });
        // If we did not know it was this device, the next request's 401 ends the session
        if (deviceId === ctx.getCurrentDeviceId()) await ctx.endSession("logout");
      },
    },
  };
}
