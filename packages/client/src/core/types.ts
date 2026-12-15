// Shapes of the SwiftGoma API (v1). Keep in sync with the server presenters.

export type ClientApp = "buyer" | "seller" | "rider";
export type ClientType = "web" | "mobile";
export type AppPlatform = "android" | "ios" | "web";
export type UserRole = "buyer" | "seller" | "rider" | "support" | "admin";
export type UserStatus = "pending" | "active" | "suspended" | "banned";
export type AuthMethod =
  | "email_code"
  | "password"
  | "passkey"
  | "google"
  | "apple";

/** Every successful response is wrapped in this envelope */
export interface ApiEnvelope<T> {
  success: true;
  data: T;
}

export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  status: UserStatus;
  /** Only set when the account is suspended or banned */
  statusReason: string | null;
  /** YYYY-MM-DD */
  dateOfBirth: string | null;
  avatarUrl: string | null;
  profileCompleted: boolean;
  twoFactorEnabled: boolean;
  createdAt: string | null;
}

export interface SessionSummary {
  id: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
  /** Seconds; sent by servers from Auth 2 on */
  accessTokenExpiresIn?: number;
}

/** What a login, an email verification or a refresh returns */
export interface SessionPayload {
  user: User;
  session: SessionSummary;
  /** Mobile only; the web gets HttpOnly cookies instead */
  tokens?: {
    tokenType: "Bearer";
    accessToken: string;
    refreshToken: string;
  };
}

export interface LoginResult {
  user: User;
  session: SessionSummary;
}

export interface MessageResult {
  message: string;
}

export interface ActiveSession {
  id: string;
  current: boolean;
  clientType: ClientType;
  authMethod: AuthMethod;
  createdAt: string | null;
  lastUsedAt: string | null;
  lastIp: string | null;
  expiresAt: string | null;
  device: {
    id: string;
    name: string;
    platform: AppPlatform;
    app: ClientApp | "backoffice";
    appVersion: string | null;
  } | null;
}

export interface Device {
  id: string;
  name: string;
  platform: AppPlatform;
  app: ClientApp | "backoffice";
  appVersion: string | null;
  lastSeenAt: string | null;
  lastIp: string | null;
  signedIn: boolean;
  current: boolean;
  createdAt: string | null;
}

export type DependencyStatus = "up" | "down" | "unknown";

export interface HealthStatus {
  status: "ok" | "degraded";
  environment: string;
  uptime: number;
  timestamp: string;
  dependencies: {
    database: DependencyStatus;
    redis: DependencyStatus;
    worker: DependencyStatus;
  };
}

export type UpdateStatus = "ok" | "update_available" | "update_required";

export interface AppVersionCheck {
  platform: "android" | "ios";
  currentVersion: string;
  status: UpdateStatus;
  minVersion: string | null;
  latestVersion: string | null;
  storeUrl: string | null;
}

/** Device info sent at every login (the server keeps one session per device) */
export interface DeviceInfo {
  id: string;
  name: string;
  platform: AppPlatform;
  appVersion?: string;
}

// ---------- Inputs ----------

export interface RegisterInput {
  name: string;
  email: string;
  /** YYYY-MM-DD; the user must be 18 or older */
  dateOfBirth: string;
  acceptTerms: true;
}

export interface EmailInput {
  email: string;
}

export interface CodeInput {
  email: string;
  /** 6 digits */
  code: string;
}

export interface PasswordLoginInput {
  email: string;
  password: string;
}

export interface ResetPasswordInput extends CodeInput {
  /** 8 to 64 characters */
  newPassword: string;
}

// ---------- Client state ----------

export type AuthStatus =
  | "idle"
  | "loading"
  | "authenticated"
  | "unauthenticated";

export interface AuthState {
  status: AuthStatus;
  user: User | null;
}

export type SessionEndReason =
  /** Refresh token expired or revoked (other device, reuse detection, suspension) */
  | "expired"
  /** The user logged out, or signed out everywhere */
  | "logout"
  /** "Ce n'était pas moi" locked the account */
  | "locked"
  /** Another browser tab ended the session */
  | "remote";

export interface ClientEvents {
  /** Every auth state change (also what useAuth() re-renders on) */
  authChange: AuthState;
  /** The session ended: go to the login screen */
  sessionEnded: { reason: SessionEndReason };
  /** Login refused: show the "Bloqué" screen with the reason */
  accountBlocked: {
    code: "ACCOUNT_SUSPENDED" | "ACCOUNT_BANNED";
    reason: string | null;
  };
  /** This app (or API) version is no longer accepted: force-update screen */
  updateRequired: {
    code: "APP_UPDATE_REQUIRED" | "API_VERSION_SUNSET";
    storeUrl: string | null;
    minVersion: string | null;
    latestVersion: string | null;
  };
  /** A newer app version exists (soft prompt) */
  updateAvailable: { latestVersion: string };
  /** A sensitive action needs a fresh login (< 10 min) */
  reauthRequired: { requestId: string | null };
}
