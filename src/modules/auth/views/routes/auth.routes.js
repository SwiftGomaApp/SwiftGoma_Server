const { Router } = require("express");
const validate = require("../../../../middlewares/validate");
const { requireClientType } = require("../../../../middlewares/clientType");
const { authLimiter } = require("../../../../middlewares/rateLimiter");
const requestContext = require("../../../../utils/requestContext");
const {
  registerBody,
  emailBody,
  verifyCodeBody,
  notMeBody,
  passwordLoginBody,
  resetPasswordBody,
} = require("../../validators/auth.validator");
const authViewModel = require("../../viewmodels/auth.viewmodel");
const authPresenter = require("../presenters/auth.presenter");
const sessionPresenter = require("../../../sessions/views/presenters/session.presenter");
const sessionCookies = require("../../../sessions/views/presenters/session.cookies");
const passwordViewModel = require("../../viewmodels/password.viewmodel");

const router = Router();

router.post(
  "/register",
  authLimiter,
  requireClientType,
  validate({ body: registerBody }),
  async (req, res) => {
    const { name, email, dateOfBirth, app } = req.validated.body;
    await authViewModel.register({
      name,
      email,
      dateOfBirth,
      app,
      context: requestContext(req),
    });
    res.status(202).json(authPresenter.presentCodeSent());
  },
);

router.post(
  "/not-me",
  authLimiter,
  validate({ body: notMeBody }),
  async (req, res) => {
    await authViewModel.reportNotMe({
      token: req.validated.body.token,
      context: requestContext(req),
    });
    sessionCookies.clearSessionCookies(res);
    res.status(200).json(authPresenter.presentAccountLocked());
  },
);

router.post(
  "/verify-email/resend",
  authLimiter,
  validate({ body: emailBody }),
  async (req, res) => {
    await authViewModel.resendVerificationCode({
      email: req.validated.body.email,
      context: requestContext(req),
    });
    res.status(202).json(authPresenter.presentCodeSent());
  },
);

router.post(
  "/verify-email",
  authLimiter,
  requireClientType,
  validate({ body: verifyCodeBody }),
  async (req, res) => {
    const result = await authViewModel.verifyEmail({
      ...req.validated.body,
      clientType: req.clientType,
      context: requestContext(req),
    });
    sessionPresenter.send(res, result, req.clientType);
  },
);

router.post(
  "/login/email-code",
  authLimiter,
  validate({ body: emailBody }),
  async (req, res) => {
    await authViewModel.requestLoginCode({
      email: req.validated.body.email,
      context: requestContext(req),
    });
    res.status(202).json(authPresenter.presentCodeSent());
  },
);

router.post(
  "/login/email-code/verify",
  authLimiter,
  requireClientType,
  validate({ body: verifyCodeBody }),
  async (req, res) => {
    const result = await authViewModel.verifyLoginCode({
      ...req.validated.body,
      clientType: req.clientType,
      context: requestContext(req),
    });
    sessionPresenter.send(res, result, req.clientType);
  },
);

router.post(
  "/login/password",
  authLimiter,
  requireClientType,
  validate({ body: passwordLoginBody }),
  async (req, res) => {
    try {
      const result = await authViewModel.loginWithPassword({
        ...req.validated.body,
        clientType: req.clientType,
        context: requestContext(req),
      });
      sessionPresenter.send(res, result, req.clientType);
    } catch (err) {
      if (err.code === "PASSWORD_LOGIN_LOCKED") {
        res.set("Retry-After", String(err.details.retryAfterSeconds));
      }
      throw err;
    }
  },
);

router.post(
  "/password/forgot",
  authLimiter,
  validate({ body: emailBody }),
  async (req, res) => {
    await passwordViewModel.requestPasswordReset({
      email: req.validated.body.email,
      context: requestContext(req),
    });
    res.status(202).json(authPresenter.presentCodeSent());
  },
);

router.post(
  "/password/reset",
  authLimiter,
  validate({ body: resetPasswordBody }),
  async (req, res) => {
    await passwordViewModel.resetPassword({
      ...req.validated.body,
      context: requestContext(req),
    });
    res.status(204).end();
  },
);

module.exports = router;
