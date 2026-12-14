const { Router } = require("express");
const validate = require("../../../../middlewares/validate");
const { requireAuth } = require("../../../../middlewares/requireAuth");
const requestContext = require("../../../../utils/requestContext");
const {
  deviceIdParams,
  renameDeviceBody,
} = require("../../validators/device.validator");
const deviceViewModel = require("../../viewmodels/device.viewmodel");
const devicePresenter = require("../presenters/device.presenter");
const sessionCookies = require("../../../sessions/views/presenters/session.cookies");

const router = Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  const devices = await deviceViewModel.listDevices({
    userId: req.auth.userId,
  });
  res.status(200).json(devicePresenter.presentList(devices, req.auth.deviceId));
});

router.patch(
  "/:id",
  validate({ params: deviceIdParams, body: renameDeviceBody }),
  async (req, res) => {
    const device = await deviceViewModel.renameDevice({
      userId: req.auth.userId,
      deviceId: req.validated.params.id,
      name: req.validated.body.name,
      context: requestContext(req),
    });
    res.status(200).json(devicePresenter.presentOne(device, req.auth.deviceId));
  },
);

router.delete(
  "/:id",
  validate({ params: deviceIdParams }),
  async (req, res) => {
    const deviceId = req.validated.params.id;
    await deviceViewModel.removeDevice({
      userId: req.auth.userId,
      deviceId,
      context: requestContext(req),
    });
    if (deviceId === req.auth.deviceId) sessionCookies.clearSessionCookies(res);
    res.status(204).end();
  },
);

module.exports = router;
