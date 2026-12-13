const { z } = require("./zod");
const { PLATFORMS } = require("../config/constants");

const appVersionQuery = z.object({
  platform: z.enum([PLATFORMS.ANDROID, PLATFORMS.IOS]),
  version: z.string().trim().min(1).max(32),
});

module.exports = { appVersionQuery };
