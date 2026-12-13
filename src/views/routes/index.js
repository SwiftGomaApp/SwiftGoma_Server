const { Router } = require("express");
const healthRoutes = require("./health.routes");
const appRoutes = require("./app.routes");
const v1Routes = require("./v1");

const router = Router();

router.use("/health", healthRoutes);
router.use("/app", appRoutes);
router.use("/v1", v1Routes);

module.exports = router;
