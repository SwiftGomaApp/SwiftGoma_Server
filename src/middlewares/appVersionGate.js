const Sentry = require("@sentry/node");
const { CLIENT_TYPES, PLATFORMS, HEADERS } = require("../config/constants");
const appVersionViewModel = require("../viewmodels/appVersion.viewmodel");
const { createError } = require("../errors");

function appVersionGate(req, res, next) {
  const platform = req.get(HEADERS.APP_PLATFORM)?.trim().toLowerCase();
  const version = req.get(HEADERS.APP_VERSION)?.trim();

  if (!platform || platform === PLATFORMS.WEB) {
    if (req.clientType === CLIENT_TYPES.MOBILE) {
      return next(createError("APP_VERSION_REQUIRED"));
    }
    return next();
  }

  if (!version) {
    return next(createError("APP_VERSION_REQUIRED"));
  }

  const result = appVersionViewModel.checkAppVersion({ platform, version });

  Sentry.setTag("app_platform", platform);
  Sentry.setTag("app_version", result.currentVersion);

  if (result.status === appVersionViewModel.UPDATE_STATUS.UPDATE_REQUIRED) {
    return next(
      createError("APP_UPDATE_REQUIRED", {
        details: {
          platform: result.platform,
          currentVersion: result.currentVersion,
          minVersion: result.minVersion,
          latestVersion: result.latestVersion,
          storeUrl: result.storeUrl,
        },
      }),
    );
  }

  if (result.status === appVersionViewModel.UPDATE_STATUS.UPDATE_AVAILABLE) {
    res.set(HEADERS.APP_UPDATE_AVAILABLE, result.latestVersion);
  }

  next();
}

module.exports = appVersionGate;
