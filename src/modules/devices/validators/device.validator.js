const { z } = require("../../../validators/zod");

const deviceIdParams = z.object({ id: z.uuid() });

const renameDeviceBody = z.object({
  name: z.string().trim().min(1).max(100),
});

module.exports = { deviceIdParams, renameDeviceBody };
