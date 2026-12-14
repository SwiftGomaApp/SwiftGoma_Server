function toIso(date) {
  return date ? date.toISOString() : null;
}

function presentSession(session, currentSessionId) {
  return {
    id: session.id,
    current: session.id === currentSessionId,
    clientType: session.clientType,
    authMethod: session.authMethod,
    createdAt: toIso(session.createdAt),
    lastUsedAt: toIso(session.lastUsedAt),
    lastIp: session.lastIp,
    expiresAt: toIso(session.expiresAt),
    device: session.device
      ? {
          id: session.device.id,
          name: session.device.name,
          platform: session.device.platform,
          app: session.device.app,
          appVersion: session.device.appVersion,
        }
      : null,
  };
}

function presentList(sessions, currentSessionId) {
  return {
    success: true,
    data: {
      sessions: sessions.map((s) => presentSession(s, currentSessionId)),
    },
  };
}

function presentRevokedCount(count) {
  return { success: true, data: { revoked: count } };
}

module.exports = { presentSession, presentList, presentRevokedCount };
