const helmet = require("helmet");
const env = require("../config/env");

const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
  crossOriginResourcePolicy: { policy: "same-site" },
  ...(env.isProduction ? {} : { strictTransportSecurity: false }),
});

module.exports = securityHeaders;
