const { ZodError } = require('zod');
const { AppError } = require('../utils/apiResponse');

function validate(schema, source = 'body') {
  return (req, _res, next) => {
    try {
      const parsed = schema.parse(req[source]);
      req[source] = parsed;
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        const details = err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        }));
        return next(
          new AppError(
            'VALIDATION_ERROR',
            details[0]?.message || 'Validation failed.',
            400,
            details
          )
        );
      }
      return next(err);
    }
  };
}

module.exports = { validate };
