function createReq({
  method = "GET",
  headers = {},
  cookies,
  query,
  body,
  params,
  clientType,
} = {}) {
  const normalized = {};
  for (const [name, value] of Object.entries(headers)) {
    normalized[name.toLowerCase()] = value;
  }

  return {
    method,
    headers: normalized,
    cookies,
    query,
    body,
    params,
    clientType,
    id: "test-request-id",
    get(name) {
      return normalized[name.toLowerCase()];
    },
  };
}

function createRes({ headersSent = false } = {}) {
  const res = { statusCode: 200, body: undefined, headers: {}, headersSent };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return res;
  };
  res.set = (name, value) => {
    res.headers[name.toLowerCase()] = value;
    return res;
  };
  return res;
}

function nextError(next) {
  return next.mock.calls[0]?.[0];
}

function catchError(fn) {
  try {
    fn();
  } catch (err) {
    return err;
  }
  throw new Error("Expected the function to throw");
}

module.exports = { createReq, createRes, nextError, catchError };
