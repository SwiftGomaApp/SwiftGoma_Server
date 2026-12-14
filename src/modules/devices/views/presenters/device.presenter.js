function toIso(date) {
  return date ? date.toISOString() : null;
}

function presentDevice(device, currentDeviceId) {
  return {
    id: device.id,
    name: device.name,
    platform: device.platform,
    app: device.app,
    appVersion: device.appVersion,
    lastSeenAt: toIso(device.lastSeenAt),
    lastIp: device.lastIp,
    signedIn: Boolean(device.signedIn),
    current: device.id === currentDeviceId,
    createdAt: toIso(device.createdAt),
  };
}

function presentList(devices, currentDeviceId) {
  return {
    success: true,
    data: { devices: devices.map((d) => presentDevice(d, currentDeviceId)) },
  };
}

function presentOne(device, currentDeviceId) {
  return {
    success: true,
    data: {
      device: presentDevice({ ...device, signedIn: true }, currentDeviceId),
    },
  };
}

module.exports = { presentDevice, presentList, presentOne };
