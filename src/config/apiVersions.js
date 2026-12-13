const API_VERSIONS = {
  v1: {
    deprecatedAt: null,
    sunsetAt: null,
    infoUrl: null,
  },
};

for (const [name, policy] of Object.entries(API_VERSIONS)) {
  const deprecated = policy.deprecatedAt
    ? Date.parse(policy.deprecatedAt)
    : null;
  const sunset = policy.sunsetAt ? Date.parse(policy.sunsetAt) : null;

  if (Number.isNaN(deprecated) || Number.isNaN(sunset)) {
    throw new Error(`apiVersions.${name}: invalid date`);
  }
  if (sunset !== null && deprecated === null) {
    throw new Error(`apiVersions.${name}: sunsetAt requires deprecatedAt`);
  }
  if (sunset !== null && sunset < deprecated) {
    throw new Error(`apiVersions.${name}: sunsetAt is before deprecatedAt`);
  }
}

module.exports = API_VERSIONS;
