const { createError } = require("../errors");

const LOCATIONS = ["params", "query", "body"];

function validate(schemas) {
  return function validateRequest(req, res, next) {
    const validated = {};
    const details = [];

    for (const location of LOCATIONS) {
      const schema = schemas[location];
      if (!schema) continue;

      const result = schema.safeParse(req[location] ?? {});
      if (result.success) {
        validated[location] = result.data;
      } else {
        for (const issue of result.error.issues) {
          details.push({
            location,
            field: issue.path.join("."),
            message: issue.message,
          });
        }
      }
    }

    if (details.length > 0) {
      return next(createError("VALIDATION_FAILED", { details }));
    }

    req.validated = validated;
    next();
  };
}

module.exports = validate;
