const { Router } = require("express");
const validate = require("../../middlewares/validate");
const { appVersionQuery } = require("../../validators/appVersion.validator");
const appVersionViewModel = require("../../viewmodels/appVersion.viewmodel");
const appVersionPresenter = require("../presenters/appVersion.presenter");

const router = Router();

router.get("/version", validate({ query: appVersionQuery }), (req, res) => {
  const result = appVersionViewModel.checkAppVersion(req.validated.query);
  res.status(200).json(appVersionPresenter.present(result));
});

module.exports = router;
