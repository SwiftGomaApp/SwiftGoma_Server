import * as Application from "expo-application";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import { AppState, Platform } from "react-native";
import { createClient, type CreateClientOptions, type SwiftGomaClient } from "./core/client";
import type { ClientPlatform, KeyValueStorage } from "./core/platform";

export interface ExpoClientOptions extends Omit<CreateClientOptions, "platform"> {
  /**
   * App version sent in X-App-Version (checked against the server's minimum).
   * Defaults to the native version (expo-application). In Expo Go that is
   * Expo Go's own version, so pass Constants.expoConfig?.version there.
   */
  appVersion?: string;
  /** Overrides the detected device name ("Pixel 8") */
  deviceName?: string;
}

/**
 * Keychain (iOS) / Keystore-encrypted storage (Android).
 * AFTER_FIRST_UNLOCK: the tokens stay readable while the phone is locked,
 * so a refresh that runs in the background does not fail.
 */
function createSecureStorage(): KeyValueStorage {
  const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };
  return {
    getItem: (key) => SecureStore.getItemAsync(key, options),
    setItem: (key, value) => SecureStore.setItemAsync(key, value, options),
    removeItem: (key) => SecureStore.deleteItemAsync(key, options),
  };
}

export function createExpoPlatform(options: { appVersion?: string; deviceName?: string } = {}): ClientPlatform {
  if (Platform.OS !== "android" && Platform.OS !== "ios") {
    throw new Error(
      `@swiftgomaapp/client/expo supports Android and iOS only (got "${Platform.OS}"); use @swiftgomaapp/client/web on the web`,
    );
  }

  return {
    clientType: "mobile",
    appPlatform: Platform.OS,
    appVersion: options.appVersion ?? Application.nativeApplicationVersion ?? null,
    storage: createSecureStorage(),
    withCredentials: false,

    getDeviceName() {
      return (
        options.deviceName ??
        Device.modelName ??
        Device.deviceName ??
        (Platform.OS === "ios" ? "iPhone" : "Android")
      );
    },

    onForeground(handler) {
      const subscription = AppState.addEventListener("change", (status) => {
        if (status === "active") handler();
      });
      return () => subscription.remove();
    },
  };
}

/** Client for the Expo apps (Bearer tokens kept in SecureStore). */
export function createExpoClient(options: ExpoClientOptions): SwiftGomaClient {
  const { appVersion, deviceName, ...rest } = options;
  return createClient({ ...rest, platform: createExpoPlatform({ appVersion, deviceName }) });
}

export * from "./index";
