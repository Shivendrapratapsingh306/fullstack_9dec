const rateLimit = require('express-rate-limit');
const { sendError } = require('../utils/apiResponse');

function createLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, 'RATE_LIMITED', message, 429),
  });
}

const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: 'Too many authentication attempts. Please wait a few minutes.',
});

const swipeRateLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Slow down! Too many swipes per minute.',
});

const reportRateLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 15,
  message: 'Too many safety reports submitted this hour.',
});

const messageRateLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Too many messages sent per minute.',
});

module.exports = {
  authLimiter,
  swipeRateLimiter,
  reportRateLimiter,
  messageRateLimiter,
};
