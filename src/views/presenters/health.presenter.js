function present(status) {
  return {
    success: true,
    data: {
      status: status.status,
      environment: status.environment,
      uptime: status.uptimeSeconds,
      timestamp: status.timestamp.toISOString(),
    },
  };
}

module.exports = { present };
