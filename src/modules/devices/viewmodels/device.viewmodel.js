const { createError } = require("../../../errors");
const deviceModel = require("../models/device.model");
const securityEventViewModel = require("../../security/viewmodels/securityEvent.viewmodel");

const { SECURITY_EVENTS } = securityEventViewModel;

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

function touch(deviceId, context = {}) {
  return deviceModel.touch(deviceId, context.ip ?? null);
}

async function listDevices({ userId }) {
  const devices = await deviceModel.findManyForUser(userId);
  return devices.map(({ _count, ...device }) => ({
    ...device,
    signedIn: _count.sessions > 0,
  }));
}

async function getOwned({ userId, deviceId }) {
  const device = await deviceModel.findOwned({ id: deviceId, userId });
  if (!device) throw createError("NOT_FOUND");
  return device;
}

async function renameDevice({ userId, deviceId, name, context = {} }) {
  await getOwned({ userId, deviceId });
  const updated = await deviceModel.update(deviceId, { name });
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.DEVICE_RENAMED,
    userId,
    deviceId,
    context,
    metadata: { name },
  });
  return updated;
}

async function removeDevice({ userId, deviceId, context = {} }) {
  const device = await getOwned({ userId, deviceId });
  await deviceModel.remove(deviceId);
  await securityEventViewModel.record({
    type: SECURITY_EVENTS.DEVICE_REMOVED,
    userId,
    deviceId,
    context,
    metadata: { name: device.name, platform: device.platform },
  });
}

module.exports = {
  registerDevice,
  touch,
  listDevices,
  renameDevice,
  removeDevice,
};
