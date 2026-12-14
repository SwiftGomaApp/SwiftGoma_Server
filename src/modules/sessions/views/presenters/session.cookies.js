const env = require("../../../../config/env");
const { COOKIES } = require("../../../../config/constants");

const REFRESH_COOKIE_PATH = "/api/v1/auth/refresh";

function baseOptions() {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "strict",
    ...(env.auth.cookieDomain ? { domain: env.auth.cookieDomain } : {}),
  };
}

function sessionCookies(result) {
  const base = baseOptions();
  return [
    {
      name: COOKIES.ACCESS_TOKEN,
      value: result.accessToken,
      options: { ...base, path: "/", expires: result.refreshTokenExpiresAt },
    },
    {
      name: COOKIES.REFRESH_TOKEN,
      value: result.refreshToken,
      options: {
        ...base,
        path: REFRESH_COOKIE_PATH,
        expires: result.refreshTokenExpiresAt,
      },
    },
  ];
}

function applyCookies(res, cookies) {
  for (const cookie of cookies) {
    res.cookie(cookie.name, cookie.value, cookie.options);
  }
}

function clearSessionCookies(res) {
  const base = baseOptions();
  res.clearCookie(COOKIES.ACCESS_TOKEN, { ...base, path: "/" });
  res.clearCookie(COOKIES.REFRESH_TOKEN, {
    ...base,
    path: REFRESH_COOKIE_PATH,
  });
}

module.exports = {
  REFRESH_COOKIE_PATH,
  sessionCookies,
  applyCookies,
  clearSessionCookies,
};
