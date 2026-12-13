const { randomUUID } = require("node:crypto");
const pinoHttp = require("pino-http");
const logger = require("../utils/logger");

const SAFE_REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;

const requestLogger = pinoHttp({
  logger,
  quietReqLogger: true,
  genReqId(req, res) {
    const incoming = req.headers["x-request-id"];
    const requestId =
      typeof incoming === "string" && SAFE_REQUEST_ID.test(incoming)
        ? incoming
        : randomUUID();
    res.setHeader("X-Request-Id", requestId);
    return requestId;
  },
  customLogLevel(req, res, err) {
    if (err || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
  autoLogging: {
    ignore: (req) => req.url === "/api/health",
  },
  serializers: {
    req(req) {
      return { id: req.id, method: req.method, url: req.url };
    },
    res(res) {
      return { statusCode: res.statusCode };
    },
  },
});

module.exports = requestLogger;
