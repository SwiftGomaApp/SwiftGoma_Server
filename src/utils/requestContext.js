function requestContext(req) {
  return {
    ip: req.ip || null,
    userAgent: req.get("User-Agent")?.slice(0, 512) || null,
    clientType: req.clientType || null,
  };
}

module.exports = requestContext;
