import type { AppPlatform, ClientType } from "./types";

/** Async key/value storage (SecureStore on mobile, localStorage on the web) */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** Messages shared between browser tabs of the same site */
export type BroadcastMessage =
  | { type: "loggedIn" }
  | { type: "refreshed" }
  | { type: "loggedOut" };

/**
 * What differs between the web and mobile apps. The web and Expo entry points
 * build one for you; write your own only for another runtime.
 */
export interface ClientPlatform {
  clientType: ClientType;
  appPlatform: AppPlatform;
  /** Required on mobile (the server refuses mobile calls without it) */
  appVersion: string | null;
  /**
   * Keeps the device ID and session metadata. On mobile it also keeps the
   * tokens, so it must be secure storage there.
   */
  storage: KeyValueStorage;
  /** Readable name shown in "my devices", e.g. "Pixel 8" or "Chrome sur Windows" */
  getDeviceName(): string;
  /** Web: send the HttpOnly session cookies */
  withCredentials: boolean;
  /** Runs `task` while holding a lock shared with other tabs (web) */
  runExclusive?<T>(name: string, task: () => Promise<T>): Promise<T>;
  /** Tells other tabs about logins, refreshes and logouts (web) */
  broadcast?: {
    post(message: BroadcastMessage): void;
    subscribe(handler: (message: BroadcastMessage) => void): () => void;
  };
  /** Calls `handler` when the app or tab comes back to the foreground */
  onForeground?(handler: () => void): () => void;
}

/** In-memory storage: for tests, server-side rendering, or private browsing */
export function createMemoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const data = new Map(Object.entries(initial));
  return {
    async getItem(key) {
      return data.get(key) ?? null;
    },
    async setItem(key, value) {
      data.set(key, value);
    },
    async removeItem(key) {
      data.delete(key);
    },
  };
}

/** Random install ID. Not a secret: it only has to be unique per install. */
export function generateDeviceId(): string {
  const cryptoApi = (globalThis as { crypto?: Crypto }).crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    cryptoApi.getRandomValues(bytes);
  } else {
    // React Native without a crypto polyfill
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40; // version 4
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80; // variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
