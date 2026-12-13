const { Router } = require("express");
const apiVersion = require("../../../middlewares/apiVersion");
const appVersionGate = require("../../../middlewares/appVersionGate");

const router = Router();

router.use(apiVersion("v1"));
router.use(appVersionGate);

module.exports = router;
