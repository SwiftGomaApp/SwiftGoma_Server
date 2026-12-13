const { Router } = require("express");
const env = require("../../config/env");
const healthViewModel = require("../../viewmodels/health.viewmodel");
const healthPresenter = require("../presenters/health.presenter");

const router = Router();

router.get("/", async (req, res) => {
  const status = await healthViewModel.getStatus();
  const httpStatus = status.status === "ok" ? 200 : 503;
  res.status(httpStatus).json(healthPresenter.present(status));
});

if (!env.isProduction) {
  router.get("/debug-error", () => {
    throw new Error("Test error from SwiftGoma server (debug route)");
  });
}

module.exports = router;
