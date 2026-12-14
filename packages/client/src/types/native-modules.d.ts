// Minimal declarations of the native modules used by the Expo entry point, so
// the package type-checks without installing Expo and React Native. They cover
// only what src/expo.ts uses, as documented for Expo SDK 58. The apps use the
// real packages' own types.

declare module "expo-secure-store" {
  export type KeychainAccessibilityConstant = number;
  export const AFTER_FIRST_UNLOCK: KeychainAccessibilityConstant;
  export interface SecureStoreOptions {
    keychainAccessible?: KeychainAccessibilityConstant;
    keychainService?: string;
    requireAuthentication?: boolean;
  }
  export function getItemAsync(
    key: string,
    options?: SecureStoreOptions,
  ): Promise<string | null>;
  export function setItemAsync(
    key: string,
    value: string,
    options?: SecureStoreOptions,
  ): Promise<void>;
  export function deleteItemAsync(
    key: string,
    options?: SecureStoreOptions,
  ): Promise<void>;
}

declare module "expo-application" {
  export const nativeApplicationVersion: string | null;
}

declare module "expo-device" {
  export const modelName: string | null;
  export const deviceName: string | null;
}

declare module "react-native" {
  export const Platform: {
    OS: "android" | "ios" | "web" | "windows" | "macos";
  };
  export type AppStateStatus =
    | "active"
    | "background"
    | "inactive"
    | "unknown"
    | "extension";
  export const AppState: {
    addEventListener(
      type: "change",
      listener: (status: AppStateStatus) => void,
    ): { remove(): void };
  };
}
