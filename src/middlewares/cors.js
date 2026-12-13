const cors = require("cors");
const env = require("../config/env");
const { HEADERS } = require("../config/constants");

const allowedOrigns = new Set(env.corsOrigins);

const corsMiddleware = cors({
  origin(origin, callback) {
    callback(null, Boolean(origin) && allowedOrigns.has(origin));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    HEADERS.CLIENT_TYPE,
    HEADERS.REQUEST_ID,
  ],
  exposedHeaders: [
    HEADERS.REQUEST_ID,
    "RateLimit",
    "RateLimit-Policy",
    "Retry-After",
  ],
  maxAge: 600,
});

module.exports = corsMiddleware;
