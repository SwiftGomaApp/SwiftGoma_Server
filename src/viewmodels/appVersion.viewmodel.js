const semver = require("semver");
const APP_VERSION_POLICY = require("../config/appVersions");
const { createError } = require("../errors");

const UPDATE_STATUS = Object.freeze({
  OK: "ok",
  UPDATE_AVAILABLE: "update_available",
  UPDATE_REQUIRED: "update_required",
});

function checkAppVersion({ platform, version }) {
  const policy = APP_VERSION_POLICY[platform];
  if (!policy) {
    throw createError("INVALID_APP_PLATFORM");
  }

  const currentVersion = semver.valid(version);
  if (!currentVersion) {
    throw createError("INVALID_APP_VERSION");
  }

  let status = UPDATE_STATUS.OK;
  if (policy.minVersion && semver.lt(currentVersion, policy.minVersion)) {
    status = UPDATE_STATUS.UPDATE_REQUIRED;
  } else if (
    policy.latestVersion &&
    semver.lt(currentVersion, policy.latestVersion)
  ) {
    status = UPDATE_STATUS.UPDATE_AVAILABLE;
  }

  return {
    platform,
    currentVersion,
    status,
    minVersion: policy.minVersion,
    latestVersion: policy.latestVersion,
    storeUrl: policy.storeUrl,
  };
}

module.exports = { checkAppVersion, UPDATE_STATUS };
