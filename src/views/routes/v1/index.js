const { Router } = require("express");
const apiVersion = require("../../../middlewares/apiVersion");
const appVersionGate = require("../../../middlewares/appVersionGate");
const authRoutes = require("../../../modules/auth/views/routes/auth.routes");
const sessionRoutes = require("../../../modules/sessions/views/routes/session.routes");
const sessionManagementRoutes = require("../../../modules/sessions/views/routes/sessionManagement.routes");
const deviceRoutes = require("../../../modules/devices/views/routes/device.routes");
const userRoutes = require("../../../modules/users/views/routes/user.routes");
const passwordManagementRoutes = require("../../../modules/auth/views/routes/passwordManagement.routes");

const router = Router();

router.use(apiVersion("v1"));
router.use(appVersionGate);

router.use("/auth", authRoutes);
router.use("/auth", sessionRoutes);
router.use("/sessions", sessionManagementRoutes);
router.use("/devices", deviceRoutes);
router.use("/users/me/password", passwordManagementRoutes);
router.use("/users", userRoutes);

module.exports = router;
