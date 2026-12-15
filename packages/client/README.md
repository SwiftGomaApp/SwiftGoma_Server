# @swiftgomaapp/client

The SwiftGoma API client for the apps: server connection and authentication.
It works in **Expo** (React Native) and on the **web** (Next.js, Vite).

- **Same calls everywhere:** `auth`, `users`, `sessions`, `devices`, `health`, `app`.
- **Tokens refresh themselves before they expire.** Only one refresh runs at a time, even across browser tabs, so the server's reuse detection never signs the user out.
- **Typed responses, one error type:** every failure is an `ApiError` with the server's code and its French message.
- **Events** for the screens every app needs: session ended, account blocked, update required.

| Entry point | Use it in |
| --- | --- |
| `@swiftgomaapp/client/expo` | Expo apps (Android, iOS): Bearer tokens kept in SecureStore |
| `@swiftgomaapp/client/web` | Next.js and Vite apps: HttpOnly cookies, no token in JavaScript |
| `@swiftgomaapp/client/react` | `SwiftGomaProvider`, `useAuth()`, `useClientEvent()` (any React app) |
| `@swiftgomaapp/client` | Core: `createClient`, `ApiError`, types |

## Install

The package is published on **GitHub Packages**. Installing it needs a token, even though the repo is public.

1. **Create a token:** GitHub → Settings → Developer settings → Personal access tokens (classic), with the **`read:packages`** scope.
2. **Add an `.npmrc` at the root of the app.** It holds no secret, so commit it:

   ```ini
   @swiftgomaapp:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${GITHUB_PACKAGES_TOKEN}
   ```

3. **Set the token as an environment variable,** `GITHUB_PACKAGES_TOKEN`, on your machine. Also set it in EAS (`eas secret:create`), Vercel and CI, then install:

   ```bash
   npm install @swiftgomaapp/client
   # Expo apps only:
   npx expo install expo-secure-store expo-application expo-device
   ```

The package is ESM only, which Metro, Next.js and Vite all support.

## Expo

```ts
// src/api/client.ts
import Constants from "expo-constants";
import { createExpoClient } from "@swiftgomaapp/client/expo";

export const client = createExpoClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL!, // https://api.swiftgoma.com
  app: "buyer", // "seller" or "rider" in the other apps
  // In Expo Go the native version is Expo Go's own: use the app's version
  appVersion: Constants.expoConfig?.version,
});
```

```tsx
// app/_layout.tsx
import { SwiftGomaProvider, useAuth, useClientEvent } from "@swiftgomaapp/client/react";
import { client } from "@/api/client";

export default function RootLayout() {
  return (
    <SwiftGomaProvider client={client}>
      <Gate />
    </SwiftGomaProvider>
  );
}

function Gate() {
  const { isLoading, isAuthenticated, user } = useAuth();
  useClientEvent("sessionEnded", () => router.replace("/login"));
  useClientEvent("updateRequired", ({ storeUrl }) => router.replace({ pathname: "/update", params: { storeUrl } }));
  useClientEvent("accountBlocked", ({ reason }) => router.replace({ pathname: "/blocked", params: { reason } }));

  if (isLoading) return <SplashScreen />;
  if (!isAuthenticated) return <Redirect href="/login" />;
  if (user?.status === "pending") return <Redirect href="/pending" />;
  return <Slot />;
}
```

## Web (Next.js, Vite)

```ts
// lib/client.ts
import { createWebClient } from "@swiftgomaapp/client/web";

export const client = createWebClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL!, // Vite: import.meta.env.VITE_API_URL
  app: "seller",
});
```

```tsx
// app/providers.tsx (Next.js App Router)
"use client";
import { SwiftGomaProvider } from "@swiftgomaapp/client/react";
import { client } from "@/lib/client";

export function Providers({ children }: { children: React.ReactNode }) {
  return <SwiftGomaProvider client={client}>{children}</SwiftGomaProvider>;
}
```

**Server setup the web apps need:**

- **Same site:** the API and the app must be on the same site, e.g. `api.swiftgoma.com` and `seller.swiftgoma.com`, so the cookies are first-party. Set `AUTH_COOKIE_DOMAIN=.swiftgoma.com` on the server.
- **CORS:** every web origin must be listed in the server's `CORS_ORIGINS`. Otherwise CORS fails, and the CSRF check refuses writes made with the session cookies.
- **Client-side only:** the web client runs in the browser. Calls from Next.js Server Components or route handlers are not supported yet, because they don't have the browser's cookies.

## Login flow (email code)

```ts
import { isApiError } from "@swiftgomaapp/client";

// Sign-up: the API answers the same whether or not the email is already used
await client.auth.register({ name, email, dateOfBirth: "1995-06-15", acceptTerms: true });
await client.auth.verifyEmail({ email, code }); // logged in on this device

// Login
await client.auth.requestLoginCode({ email });
try {
  const { user } = await client.auth.verifyLoginCode({ email, code });
} catch (error) {
  if (isApiError(error) && error.code === "INVALID_CODE") showError(error.message);
}

await client.auth.logout();
```

The device ID, the device name, the app and the platform are sent for you at every login.

## Passwords

A password is optional: the email code always works, even while password login is locked.

```ts
// Login
try {
  await client.auth.loginWithPassword({ email, password });
} catch (error) {
  if (!isApiError(error)) throw error;
  if (error.code === "INVALID_CREDENTIALS") showError(error.message); // same for an unknown email
  if (error.code === "PASSWORD_LOGIN_LOCKED") offerEmailCode(error.retryAfterSeconds);
}

// Forgotten password: signs out every device and does not log in
await client.auth.requestPasswordReset({ email });
await client.auth.resetPassword({ email, code, newPassword }); // then go to the login screen

// Set a first password or change it: this device stays logged in, the others are signed out
await client.users.setPassword(newPassword); // needs a login < 10 min, else REAUTH_REQUIRED
```

A new password has 8 to 64 characters. One that is too common, leaked online or equal to the email is refused with `VALIDATION_FAILED`: show `error.validationIssues` under the field. On a forgotten-password reset, the code stays valid, so the user can just pick another password.

## Sessions and devices

```ts
const sessions = await client.sessions.list(); // `current: true` marks this device
await client.sessions.revoke(sessionId);
const count = await client.sessions.revokeOthers(); // "sign out all other devices"
await client.sessions.revokeAll(); // needs a login < 10 min, else REAUTH_REQUIRED

const devices = await client.devices.list();
await client.devices.rename(deviceId, "Téléphone perso");
await client.devices.remove(deviceId);

// "Ce n'était pas moi" page (web): the token is in the URL fragment
const token = new URLSearchParams(location.hash.slice(1)).get("token");
if (token) await client.auth.reportNotMe({ token });
```

## How refresh works

- **Proactive:**
  - After each login or refresh, a timer refreshes the access token 60 s before it expires (`refreshBeforeExpiryMs`).
  - A request about to leave with an almost-expired token refreshes first.
  - Coming back to the foreground (app or browser tab) checks too.
- **Single flight:** concurrent calls share one refresh. On the web, a lock shared across tabs (Web Locks API) makes sure only one tab refreshes; the others pick up the new session.
- **Fallback:** if the server still answers `ACCESS_TOKEN_EXPIRED` (the app was asleep, or the clock jumped), the client refreshes once and replays the request.
- **Session end:** a refused refresh (`INVALID_REFRESH_TOKEN`) ends the session and emits `sessionEnded`. A refresh that fails because the device is offline keeps the session and retries in 30 s.
- **Clocks:** expiry is computed from the token lifetime the server sends (`accessTokenExpiresIn`), so a phone with a wrong clock still refreshes on time.

## Events

| Event | When | Typical reaction |
| --- | --- | --- |
| `authChange` | Any change of `{ status, user }` | `useAuth()` already re-renders |
| `sessionEnded` | `{ reason: "expired" \| "logout" \| "locked" \| "remote" }` | Go to login |
| `accountBlocked` | Login refused: suspended or banned, with the reason | "Bloqué" screen |
| `updateRequired` | `APP_UPDATE_REQUIRED` or `API_VERSION_SUNSET` | Force-update screen (`storeUrl`) |
| `updateAvailable` | Server announced a newer version | Soft prompt |
| `reauthRequired` | Sensitive action needs a fresh login | Ask for a code or the password again |

```ts
const off = client.on("sessionEnded", ({ reason }) => { /* ... */ });
off();
```

## Errors

Every call rejects with an `ApiError`, which has these fields:

- `status`: `0` when the server could not be reached.
- `code`: the server code (`INVALID_CODE`, `TOO_MANY_REQUESTS`, …), or a client code: `NETWORK_ERROR`, `TIMEOUT`, `CANCELED` or `UNKNOWN_ERROR`.
- `message`: in French, ready to display.
- `details`
- `requestId`: give it to support.
- `retryAfterSeconds`
- `isNetworkError`
- `validationIssues`: the field errors, for forms.

GET requests that get no answer are retried twice. POSTs never are.

## Endpoints not wrapped yet

`client.http` is the configured axios instance, with the headers, auth and refresh already set up:

```ts
const { data } = await client.http.get("/v1/something");
```

## Development

The package lives in `packages/client` of the server repo, with its own dependencies.

```bash
cd packages/client
npm install
npm run typecheck
npm test
npm run build
```

**Releasing:**

1. Bump `version` in `packages/client/package.json`.
2. Merge the change.
3. Push a tag `client-v<version>`, for example `client-v0.2.0`. The **Client package publish** workflow tests, builds and publishes it.

Each server PR that changes an endpoint needs a matching client release.
