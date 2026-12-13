const { Router } = require("express");
const healthViewModel = require("../../viewmodels/health.viewmodel");
const healthPresenter = require("../presenters/health.presenter");

const router = Router();

router.get("/", (req, res) => {
  const status = healthViewModel.getStatus();
  res.status(200).json(healthPresenter.present(status));
});

module.exports = router;
