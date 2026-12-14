import { defineConfig } from "tsup";

// JavaScript only: TypeScript 7 (native compiler) has no JS API for tsup's dts
// step, so declarations are emitted by `tsc -p tsconfig.build.json` afterwards.
const NATIVE_PEERS = ["react-native", "expo-secure-store", "expo-application", "expo-device"];

export default defineConfig([
  {
    entry: { index: "src/index.ts", web: "src/web.ts", expo: "src/expo.ts" },
    format: ["esm"],
    target: "es2020",
    splitting: true, // core is shared between entries: one copy of ApiError
    sourcemap: true,
    dts: false,
    external: NATIVE_PEERS,
  },
  {
    // Only type imports from the core, so no runtime duplication
    entry: { react: "src/react.ts" },
    format: ["esm"],
    target: "es2020",
    sourcemap: true,
    dts: false,
    external: ["react"],
    // Lets Next.js App Router import the provider from a Server Component file
    banner: { js: '"use client";' },
  },
]);
