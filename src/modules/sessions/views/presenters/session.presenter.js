const env = require("../../../../config/env");
const { CLIENT_TYPES } = require("../../../../config/constants");
const userPresenter = require("../../../users/views/presenters/user.presenter");
const sessionCookies = require("./session.cookies");

function present(result, clientType) {
  const data = {
    user: userPresenter.presentUser(result.user),
    session: {
      id: result.sessionId,
      accessTokenExpiresAt: result.accessTokenExpiresAt.toISOString(),
      // Relative lifetime: clients schedule the refresh from it, so a device
      // with a wrong clock still refreshes on time
      accessTokenExpiresIn: env.auth.accessTokenTtlSeconds,
      refreshTokenExpiresAt: result.refreshTokenExpiresAt.toISOString(),
    },
  };

  if (clientType === CLIENT_TYPES.MOBILE) {
    data.tokens = {
      tokenType: "Bearer",
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    };
  }

  return {
    body: { success: true, data },
    cookies:
      clientType === CLIENT_TYPES.WEB
        ? sessionCookies.sessionCookies(result)
        : [],
  };
}

function send(res, result, clientType, status = 200) {
  const { body, cookies } = present(result, clientType);
  sessionCookies.applyCookies(res, cookies);
  res.status(status).json(body);
}

module.exports = { present, send };
