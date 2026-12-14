const CLIENT_TYPES = Object.freeze({
  WEB: "web",
  MOBILE: "mobile",
});

const PLATFORMS = Object.freeze({
  ANDROID: "android",
  IOS: "ios",
  WEB: "web",
});

const CLIENT_APPS = Object.freeze({
  BUYER: "buyer",
  SELLER: "seller",
  RIDER: "rider",
  BACKOFFICE: "backoffice",
});

const USER_ROLES = Object.freeze({
  BUYER: "buyer",
  SELLER: "seller",
  RIDER: "rider",
  SUPPORT: "support",
  ADMIN: "admin",
});

const USER_STATUSES = Object.freeze({
  PENDING: "pending",
  ACTIVE: "active",
  SUSPENDED: "suspended",
  BANNED: "banned",
});

const LEGAL_VERSIONS = Object.freeze({
  terms: "2026-12-01",
  privacy: "2026-12-01",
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

module.exports = {
  CLIENT_TYPES,
  PLATFORMS,
  CLIENT_APPS,
  USER_ROLES,
  USER_STATUSES,
  LEGAL_VERSIONS,
  HEADERS,
  COOKIES,
};
