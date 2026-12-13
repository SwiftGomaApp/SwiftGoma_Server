const semver = require("semver");
const env = require("./env");
const { PLATFORMS } = require("./constants");

const APP_VERSION_POLICY = {
  [PLATFORMS.ANDROID]: env.mobileApps.android,
  [PLATFORMS.IOS]: env.mobileApps.ios,
};

for (const [platform, policy] of Object.entries(APP_VERSION_POLICY)) {
  for (const key of ["minVersion", "latestVersion"]) {
    if (policy[key] && !semver.valid(policy[key])) {
      throw new Error(
        `App version policy (${platform}.${key}) is not valid semver: ${policy[key]}`,
      );
    }
  }
  if (
    policy.minVersion &&
    policy.latestVersion &&
    semver.gt(policy.minVersion, policy.latestVersion)
  ) {
    throw new Error(
      `App version policy (${platform}): minVersion is greater than latestVersion`,
    );
  }
}

module.exports = APP_VERSION_POLICY;
