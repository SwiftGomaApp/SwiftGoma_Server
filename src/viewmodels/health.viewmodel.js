const env = require("../config/env");

function getStatus() {
  return {
    status: "ok",
    environment: env.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date(),
  };
}

module.exports = { getStatus };
