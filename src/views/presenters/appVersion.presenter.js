function present(result) {
  return {
    success: true,
    data: {
      platform: result.platform,
      currentVersion: result.currentVersion,
      status: result.status,
      minVersion: result.minVersion,
      latestVersion: result.latestVersion,
      storeUrl: result.storeUrl,
    },
  };
}

module.exports = { present };
