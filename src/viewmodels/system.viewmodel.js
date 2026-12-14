const workerHeartbeatModel = require("../models/workerHeartbeat.model");

async function recordWorkerHeartbeat() {
  const now = Date.now();
  await workerHeartbeatModel.saveHeartbeat(now);
  return { recordedAt: new Date(now).toISOString() };
}

async function getWorkerStatus() {
  try {
    const lastHeartbeat = await workerHeartbeatModel.getHeartbeat();
    return lastHeartbeat ? "up" : "down";
  } catch {
    return "unknown";
  }
}

module.exports = { recordWorkerHeartbeat, getWorkerStatus };
