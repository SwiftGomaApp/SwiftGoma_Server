const { Router } = require("express");
const { requireAuth } = require("../../../../middlewares/requireAuth");
const userViewModel = require("../../viewmodels/user.viewmodel");
const userPresenter = require("../presenters/user.presenter");

const router = Router();

router.get("/me", requireAuth, async (req, res) => {
  const user = await userViewModel.getProfile(req.auth.userId);
  res.status(200).json(userPresenter.present(user));
});

module.exports = router;
