const CLIENT_TYPES = Object.freeze({
  WEB: "web",
  MOBILE: "mobile",
});

const HEADERS = Object.freeze({
  CLIENT_TYPE: "X-Client-Type",
  REQUEST_ID: "X-Request-Id",
});

const COOKIES = Object.freeze({
  ACCESS_TOKEN: "swg-access-token",
  REFRESH_TOKEN: "swg-refresh-token",
});

module.exports = { CLIENT_TYPES, HEADERS, COOKIES };
