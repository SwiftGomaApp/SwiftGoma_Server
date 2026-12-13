const { z } = require("./zod");

const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const idParam = z.object({
  id: z.string().trim().min(1).max(64),
});

module.exports = { paginationQuery, idParam };
