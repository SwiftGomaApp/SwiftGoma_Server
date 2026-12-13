const Sentry = require("@sentry/node");

function sentryContext(req, res, next) {
  Sentry.setTag("request_id", req.id);
  next();
}

module.exports = sentryContext;
