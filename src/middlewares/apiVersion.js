const Sentry = require("@sentry/node");
const API_VERSIONS = require("../config/apiVersions");
const { createError } = require("../errors");

function apiVersion(version) {
  const policy = API_VERSIONS[version];
  if (!policy) {
    throw new Error(
      `Unknown API version "${version}": add it to src/config/apiVersions.js`,
    );
  }

  const deprecatedAt = policy.deprecatedAt
    ? new Date(policy.deprecatedAt)
    : null;
  const sunsetAt = policy.sunsetAt ? new Date(policy.sunsetAt) : null;

  return function apiVersionMiddleware(req, res, next) {
    req.apiVersion = version;
    Sentry.setTag("api_version", version);

    if (sunsetAt && Date.now() >= sunsetAt.getTime()) {
      return next(createError("API_VERSION_SUNSET"));
    }

    if (deprecatedAt) {
      res.set("Deprecation", `@${Math.floor(deprecatedAt.getTime() / 1000)}`);
      if (sunsetAt) res.set("Sunset", sunsetAt.toUTCString());
      if (policy.infoUrl)
        res.set(
          "Link",
          `<${policy.infoUrl}>; rel="deprecation"; type="text/html"`,
        );
    }

    next();
  };
}

module.exports = apiVersion;
