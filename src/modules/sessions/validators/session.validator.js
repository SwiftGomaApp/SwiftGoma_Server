const { z } = require("../../../validators/zod");

const sessionIdParams = z.object({ id: z.uuid() });

module.exports = { sessionIdParams };
