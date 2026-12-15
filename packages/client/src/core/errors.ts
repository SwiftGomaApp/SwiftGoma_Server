import axios from "axios";

/** Codes the server sends (src/errors/errorCatalog.js) */
export const SERVER_ERROR_CODES = [
  "BAD_REQUEST",
  "VALIDATION_FAILED",
  "INVALID_JSON",
  "INVALID_CLIENT_TYPE",
  "INVALID_APP_PLATFORM",
  "INVALID_APP_VERSION",
  "APP_VERSION_REQUIRED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "CSRF_FAILED",
  "APP_UPDATE_REQUIRED",
  "NOT_FOUND",
  "ROUTE_NOT_FOUND",
  "CONFLICT",
  "API_VERSION_SUNSET",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "TOO_MANY_REQUESTS",
  "INTERNAL_ERROR",
  "SERVICE_UNAVAILABLE",
  "INVALID_CODE",
  "UNDERAGE",
  "ACCESS_TOKEN_EXPIRED",
  "INVALID_REFRESH_TOKEN",
  "SIGNUP_NOT_ALLOWED",
  "ACCOUNT_APP_MISMATCH",
  "ACCOUNT_SUSPENDED",
  "ACCOUNT_BANNED",
  "EMAIL_CODE_LIMIT",
  "INVALID_ACTION_TOKEN",
  "REAUTH_REQUIRED",
  "INVALID_CREDENTIALS",
  "PASSWORD_LOGIN_LOCKED",
] as const;

export type ServerErrorCode = (typeof SERVER_ERROR_CODES)[number];

/** Codes produced by the client itself (no usable server answer) */
export type ClientErrorCode = "NETWORK_ERROR" | "TIMEOUT" | "CANCELED" | "UNKNOWN_ERROR";

/** Known codes autocomplete; codes added on the server later still type-check */
export type ApiErrorCode = ServerErrorCode | ClientErrorCode | (string & {});

export interface ValidationIssue {
  location: string;
  field: string;
  message: string;
}

const MESSAGES = {
  NETWORK_ERROR: "Connexion impossible. Vérifiez votre connexion internet.",
  TIMEOUT: "Le serveur met trop de temps à répondre. Réessayez.",
  CANCELED: "Requête annulée.",
  UNKNOWN_ERROR: "Une erreur est survenue. Réessayez.",
} as const;

export interface ApiErrorInit {
  status: number;
  code: ApiErrorCode;
  message: string;
  details?: unknown;
  requestId?: string | null;
  retryAfterSeconds?: number | null;
  cause?: unknown;
}

/** The single error type every client call rejects with. Messages are in French. */
export class ApiError extends Error {
  /** HTTP status; 0 when the server could not be reached */
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details: unknown;
  /** Give this to support: it finds the request in the server logs */
  readonly requestId: string | null;
  /** From Retry-After on 429 responses */
  readonly retryAfterSeconds: number | null;

  constructor(init: ApiErrorInit) {
    super(init.message, init.cause === undefined ? undefined : { cause: init.cause });
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.details = init.details;
    this.requestId = init.requestId ?? null;
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  /** The request never got an answer (offline, DNS, timeout) */
  get isNetworkError(): boolean {
    return this.code === "NETWORK_ERROR" || this.code === "TIMEOUT";
  }

  /** Field errors of a VALIDATION_FAILED response, for forms */
  get validationIssues(): ValidationIssue[] {
    return this.code === "VALIDATION_FAILED" && Array.isArray(this.details)
      ? (this.details as ValidationIssue[])
      : [];
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function readHeader(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== "object") return null;
  const getter = (headers as { get?: (n: string) => unknown }).get;
  const value =
    typeof getter === "function"
      ? getter.call(headers, name)
      : (headers as Record<string, unknown>)[name.toLowerCase()];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

interface ServerErrorBody {
  error?: { code?: unknown; message?: unknown; details?: unknown; requestId?: unknown };
}

/** Turns anything thrown by axios (or our own code) into an ApiError. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (axios.isCancel(error)) {
    return new ApiError({ status: 0, code: "CANCELED", message: MESSAGES.CANCELED, cause: error });
  }

  if (axios.isAxiosError(error)) {
    const response = error.response;
    if (!response) {
      const timedOut = error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";
      return new ApiError({
        status: 0,
        code: timedOut ? "TIMEOUT" : "NETWORK_ERROR",
        message: timedOut ? MESSAGES.TIMEOUT : MESSAGES.NETWORK_ERROR,
        cause: error,
      });
    }

    const headerRequestId = readHeader(response.headers, "x-request-id");
    const retryAfterSeconds = parseRetryAfter(readHeader(response.headers, "retry-after"));
    const body = (response.data ?? {}) as ServerErrorBody;
    const serverError = body.error;

    if (serverError && typeof serverError.code === "string") {
      return new ApiError({
        status: response.status,
        code: serverError.code,
        message: typeof serverError.message === "string" ? serverError.message : MESSAGES.UNKNOWN_ERROR,
        details: serverError.details,
        requestId: typeof serverError.requestId === "string" ? serverError.requestId : headerRequestId,
        retryAfterSeconds,
        cause: error,
      });
    }

    return new ApiError({
      status: response.status,
      code: "UNKNOWN_ERROR",
      message: MESSAGES.UNKNOWN_ERROR,
      requestId: headerRequestId,
      retryAfterSeconds,
      cause: error,
    });
  }

  return new ApiError({
    status: 0,
    code: "UNKNOWN_ERROR",
    message: error instanceof Error && error.message ? error.message : MESSAGES.UNKNOWN_ERROR,
    cause: error,
  });
}
