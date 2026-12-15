const { Router } = require("express");
const validate = require("../../../../middlewares/validate");
const {
  requireAuth,
  requireRecentAuth,
} = require("../../../../middlewares/requireAuth");
const { authLimiter } = require("../../../../middlewares/rateLimiter");
const requestContext = require("../../../../utils/requestContext");
const { changePasswordBody } = require("../../validators/auth.validator");
const passwordViewModel = require("../../viewmodels/password.viewmodel");

const router = Router();

router.put(
  "/",
  authLimiter,
  requireAuth,
  requireRecentAuth,
  validate({ body: changePasswordBody }),
  async (req, res) => {
    await passwordViewModel.changePassword({
      userId: req.auth.userId,
      newPassword: req.validated.body.newPassword,
      currentSessionId: req.auth.sessionId,
      context: requestContext(req),
    });
    res.status(204).end();
  },
);

module.exports = router;
