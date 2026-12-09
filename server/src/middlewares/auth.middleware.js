const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const { AppError } = require('../utils/apiResponse');

async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      return next(new AppError('UNAUTHORIZED', 'Authentication token is required.', 401));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch {
      return next(new AppError('INVALID_TOKEN', 'Session expired or invalid token.', 401));
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return next(new AppError('UNAUTHORIZED', 'Account no longer exists.', 401));
    }
    if (user.isBanned) {
      return next(new AppError('ACCOUNT_BANNED', 'Your account has been suspended.', 403));
    }

    // Update lastActiveAt softly in background (throttled to >5 min)
    if (!user.lastActiveAt || Date.now() - user.lastActiveAt.getTime() > 300000) {
      User.updateOne({ _id: user._id }, { $set: { lastActiveAt: new Date() } }).catch(() => {});
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return next();
  return authenticate(req, _res, next);
}

module.exports = { authenticate, optionalAuth };
