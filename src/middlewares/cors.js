const cors = require("cors");
const env = require("../config/env");
const { HEADERS } = require("../config/constants");

const allowedOrigins = new Set(env.corsOrigins);

const corsMiddleware = cors({
  origin(origin, callback) {
    callback(null, Boolean(origin) && allowedOrigins.has(origin));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    HEADERS.CLIENT_TYPE,
    HEADERS.REQUEST_ID,
    HEADERS.APP_PLATFORM,
    HEADERS.APP_VERSION,
  ],
  exposedHeaders: [
    HEADERS.REQUEST_ID,
    HEADERS.APP_UPDATE_AVAILABLE,
    "RateLimit",
    "RateLimit-Policy",
    "Retry-After",
    "Deprecation",
    "Sunset",
    "Link",
  ],
  maxAge: 600,
});

module.exports = corsMiddleware;
