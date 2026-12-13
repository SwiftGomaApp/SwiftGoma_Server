const CLIENT_TYPES = Object.freeze({
  WEB: "web",
  MOBILE: "mobile",
});

const PLATFORMS = Object.freeze({
  ANDROID: "android",
  IOS: "ios",
  WEB: "web",
});

const HEADERS = Object.freeze({
  CLIENT_TYPE: "X-Client-Type",
  REQUEST_ID: "X-Request-Id",
  APP_PLATFORM: "X-App-Platform",
  APP_VERSION: "X-App-Version",
  APP_UPDATE_AVAILABLE: "X-App-Update-Available",
});

const COOKIES = Object.freeze({
  ACCESS_TOKEN: "swg-access-token",
  REFRESH_TOKEN: "swg-refresh-token",
});

module.exports = { CLIENT_TYPES, PLATFORMS, HEADERS, COOKIES };
