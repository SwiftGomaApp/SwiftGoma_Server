const { Router } = require("express");
const validate = require("../../../../middlewares/validate");
const {
  requireAuth,
  requireRecentAuth,
} = require("../../../../middlewares/requireAuth");
const requestContext = require("../../../../utils/requestContext");
const { sessionIdParams } = require("../../validators/session.validator");
const sessionViewModel = require("../../viewmodels/session.viewmodel");
const sessionListPresenter = require("../presenters/sessionList.presenter");
const sessionCookies = require("../presenters/session.cookies");

const router = Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  const sessions = await sessionViewModel.listSessions({
    userId: req.auth.userId,
  });
  res
    .status(200)
    .json(sessionListPresenter.presentList(sessions, req.auth.sessionId));
});

router.post("/revoke-others", async (req, res) => {
  const count = await sessionViewModel.revokeOtherSessions({
    userId: req.auth.userId,
    currentSessionId: req.auth.sessionId,
    context: requestContext(req),
  });
  res.status(200).json(sessionListPresenter.presentRevokedCount(count));
});

router.post("/revoke-all", requireRecentAuth, async (req, res) => {
  await sessionViewModel.revokeAllSessions({
    userId: req.auth.userId,
    context: requestContext(req),
  });
  sessionCookies.clearSessionCookies(res);
  res.status(204).end();
});

router.delete(
  "/:id",
  validate({ params: sessionIdParams }),
  async (req, res) => {
    const { current } = await sessionViewModel.revokeUserSession({
      userId: req.auth.userId,
      sessionId: req.validated.params.id,
      currentSessionId: req.auth.sessionId,
      context: requestContext(req),
    });
    if (current) sessionCookies.clearSessionCookies(res);
    res.status(204).end();
  },
);

module.exports = router;
