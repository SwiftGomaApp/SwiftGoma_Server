const { Router } = require("express");
const { CLIENT_TYPES, COOKIES } = require("../../../../config/constants");
const { createError } = require("../../../../errors");
const validate = require("../../../../middlewares/validate");
const { requireClientType } = require("../../../../middlewares/clientType");
const { requireAuth } = require("../../../../middlewares/requireAuth");
const { authLimiter } = require("../../../../middlewares/rateLimiter");
const requestContext = require("../../../../utils/requestContext");
const { z } = require("../../../../validators/zod");
const sessionViewModel = require("../../viewmodels/session.viewmodel");
const sessionPresenter = require("../presenters/session.presenter");
const sessionCookies = require("../presenters/session.cookies");

const router = Router();

const refreshBody = z.object({
  refreshToken: z.string().trim().max(200).optional(),
});

router.post(
  "/refresh",
  authLimiter,
  requireClientType,
  validate({ body: refreshBody }),
  async (req, res) => {
    const isWeb = req.clientType === CLIENT_TYPES.WEB;
    const refreshToken = isWeb
      ? req.cookies?.[COOKIES.REFRESH_TOKEN]
      : req.validated.body.refreshToken;

    try {
      if (!refreshToken) throw createError("INVALID_REFRESH_TOKEN");
      const result = await sessionViewModel.refreshSession({
        refreshToken,
        context: requestContext(req),
      });
      sessionPresenter.send(res, result, req.clientType);
    } catch (err) {
      if (isWeb && err.code === "INVALID_REFRESH_TOKEN") {
        sessionCookies.clearSessionCookies(res);
      }
      throw err;
    }
  },
);

router.post("/logout", requireAuth, async (req, res) => {
  await sessionViewModel.revokeSession({
    sessionId: req.auth.sessionId,
    userId: req.auth.userId,
    context: requestContext(req),
  });
  sessionCookies.clearSessionCookies(res);
  res.status(204).end();
});

module.exports = router;
