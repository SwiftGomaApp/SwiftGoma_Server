const deviceModel = require("../models/device.model");

async function registerDevice({ userId, device, app, context = {} }) {
  const existing = await deviceModel.findByClientId(userId, device.id);
  const saved = await deviceModel.upsert({
    userId,
    clientDeviceId: device.id,
    data: {
      name: device.name,
      platform: device.platform,
      app,
      appVersion: device.appVersion ?? null,
      lastSeenAt: new Date(),
      lastIp: context.ip ?? null,
    },
  });
  return { device: saved, isNew: !existing };
}

module.exports = { registerDevice };
