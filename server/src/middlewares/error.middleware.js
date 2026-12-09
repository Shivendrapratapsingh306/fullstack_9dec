const { AppError, sendError } = require('../utils/apiResponse');
const env = require('../config/env');

function notFoundHandler(req, res) {
  return sendError(res, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found.`, 404);
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.code, err.message, err.status, err.details);
  }

  if (err && err.name === 'CastError') {
    return sendError(res, 'INVALID_ID', `Invalid identifier for ${err.path || 'resource'}.`, 400);
  }

  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'resource';
    return sendError(res, 'DUPLICATE_CONFLICT', `${field} already exists.`, 409);
  }

  if (err && err.name === 'MulterError') {
    return sendError(res, 'UPLOAD_ERROR', err.message, 400);
  }

  if (env.nodeEnv !== 'test') {
    console.error('[error]', err);
  }

  return sendError(
    res,
    'INTERNAL_SERVER_ERROR',
    'An unexpected server error occurred.',
    500
  );
}

module.exports = { notFoundHandler, errorHandler };
