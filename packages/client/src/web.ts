import { createClient, type CreateClientOptions, type SwiftGomaClient } from "./core/client";
import { createMemoryStorage, type BroadcastMessage, type ClientPlatform, type KeyValueStorage } from "./core/platform";

export interface WebClientOptions extends Omit<CreateClientOptions, "platform"> {
  /** Overrides the detected name ("Chrome sur Windows") shown in "my devices" */
  deviceName?: string;
}

const CHANNEL_NAME = "swiftgoma-auth";

/**
 * localStorage, or memory when it is unavailable (server-side rendering,
 * blocked storage). Holds the device ID and session timing only: on the web
 * the tokens are HttpOnly cookies and never reach JavaScript.
 */
function createWebStorage(): KeyValueStorage {
  const memory = createMemoryStorage();
  const local = (): Storage | null => {
    try {
      return typeof window !== "undefined" && window.localStorage ? window.localStorage : null;
    } catch {
      return null;
    }
  };

  return {
    async getItem(key) {
      const store = local();
      return store ? store.getItem(key) : memory.getItem(key);
    },
    async setItem(key, value) {
      const store = local();
      if (store) store.setItem(key, value);
      else await memory.setItem(key, value);
    },
    async removeItem(key) {
      const store = local();
      if (store) store.removeItem(key);
      else await memory.removeItem(key);
    },
  };
}

/** "Chrome sur Windows", "Safari sur iPhone", ... */
export function describeBrowser(userAgent: string): string {
  const ua = userAgent || "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /SamsungBrowser\//.test(ua)
          ? "Samsung Internet"
          : /Chrome\/|CriOS\//.test(ua)
            ? "Chrome"
            : /Safari\//.test(ua)
              ? "Safari"
              : "Navigateur";
  const os = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X|Macintosh/.test(ua)
            ? "Mac"
            : /CrOS/.test(ua)
              ? "Chromebook"
              : /Linux/.test(ua)
                ? "Linux"
                : null;
  return os ? `${browser} sur ${os}` : browser;
}

export function createWebPlatform(options: { deviceName?: string } = {}): ClientPlatform {
  const hasWindow = typeof window !== "undefined";

  return {
    clientType: "web",
    appPlatform: "web",
    appVersion: null,
    storage: createWebStorage(),
    withCredentials: true,

    getDeviceName() {
      if (options.deviceName) return options.deviceName;
      return describeBrowser(typeof navigator !== "undefined" ? navigator.userAgent : "");
    },

    // One tab refreshes at a time: two parallel refreshes would trip the
    // server's reuse detection and revoke the session
    runExclusive<T>(name: string, task: () => Promise<T>): Promise<T> {
      const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
      return locks ? locks.request(name, task) : task();
    },

    broadcast:
      hasWindow && typeof BroadcastChannel !== "undefined"
        ? {
            post(message: BroadcastMessage) {
              const channel = new BroadcastChannel(CHANNEL_NAME);
              channel.postMessage(message);
              channel.close();
            },
            subscribe(handler) {
              const channel = new BroadcastChannel(CHANNEL_NAME);
              channel.onmessage = (event: MessageEvent<BroadcastMessage>) => handler(event.data);
              return () => channel.close();
            },
          }
        : undefined,

    onForeground(handler) {
      if (typeof document === "undefined") return () => {};
      const listener = () => {
        if (document.visibilityState === "visible") handler();
      };
      document.addEventListener("visibilitychange", listener);
      return () => document.removeEventListener("visibilitychange", listener);
    },
  };
}

/**
 * Client for the Next.js and Vite web apps (HttpOnly cookies).
 * The API must be on the same site as the app, e.g. api.swiftgoma.com and
 * swiftgoma.com, and the app's origin must be in the server's CORS_ORIGINS.
 */
export function createWebClient(options: WebClientOptions): SwiftGomaClient {
  const { deviceName, ...rest } = options;
  return createClient({ ...rest, platform: createWebPlatform({ deviceName }) });
}

export * from "./index";
