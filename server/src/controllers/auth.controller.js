const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User, Notification, Invite } = require('../models');
const { AppError, sendSuccess } = require('../utils/apiResponse');

function signTokens(user) {
  const accessToken = jwt.sign(
    { sub: String(user._id), role: user.role },
    env.jwtSecret,
    { expiresIn: '2h' }
  );
  const refreshToken = jwt.sign(
    { sub: String(user._id), type: 'refresh' },
    env.jwtRefreshSecret,
    { expiresIn: '7d' }
  );
  return { accessToken, refreshToken };
}

function sanitizeAuthUser(user) {
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.passwordHash;
  return obj;
}

async function generateUniqueUsername(baseName, email) {
  const raw = (baseName || email.split('@')[0] || 'builder')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 20);
  const seed = raw.length >= 3 ? raw : `user_${raw}`;
  let candidate = seed;
  let suffix = 1;
  while (await User.exists({ username: candidate })) {
    candidate = `${seed}${suffix}`;
    suffix += 1;
  }
  return candidate;
}

async function register(req, res, next) {
  try {
    const { name, email, password, role, username } = req.body;
    const exists = await User.findOne({ email });
    if (exists) {
      return next(new AppError('EMAIL_IN_USE', 'An account with this email already exists.', 409));
    }

    let finalUsername = username;
    if (finalUsername) {
      const usernameTaken = await User.exists({ username: finalUsername });
      if (usernameTaken) {
        return next(new AppError('USERNAME_TAKEN', 'This username is already taken.', 409));
      }
    } else {
      finalUsername = await generateUniqueUsername(name, email);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      organiserApproved: role !== 'ORGANISER',
      username: finalUsername,
      completeness: 0,
    });

    const tokens = signTokens(user);
    return sendSuccess(
      res,
      {
        user: sanitizeAuthUser(user),
        ...tokens,
      },
      role === 'ORGANISER'
        ? 'Organiser account created. An Admin will approve event creation shortly.'
        : 'Welcome to TeamUp!',
      201
    );
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return next(new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401));
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return next(new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401));
    }

    if (user.isBanned) {
      return next(
        new AppError(
          'ACCOUNT_BANNED',
          user.banReason ? `Account suspended: ${user.banReason}` : 'Your account has been suspended.',
          403
        )
      );
    }

    user.lastActiveAt = new Date();
    await user.save();

    const tokens = signTokens(user);
    return sendSuccess(res, {
      user: sanitizeAuthUser(user),
      ...tokens,
    });
  } catch (err) {
    return next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, env.jwtRefreshSecret);
    } catch {
      return next(new AppError('INVALID_REFRESH_TOKEN', 'Refresh token invalid or expired.', 401));
    }

    const user = await User.findById(decoded.sub);
    if (!user || user.isBanned) {
      return next(new AppError('UNAUTHORIZED', 'Account unavailable.', 401));
    }
    const tokens = signTokens(user);
    return sendSuccess(res, { user: sanitizeAuthUser(user), ...tokens });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const [unreadNotifications, pendingInvites] = await Promise.all([
      Notification.countDocuments({ userId: req.user._id, read: false }),
      Invite.countDocuments({
        userId: req.user._id,
        status: 'PENDING',
        expiresAt: { $gt: new Date() },
      }),
    ]);

    return sendSuccess(res, {
      user: sanitizeAuthUser(req.user),
      unreadNotifications,
      pendingInvites,
    });
  } catch (err) {
    return next(err);
  }
}

function logout(_req, res) {
  return sendSuccess(res, { loggedOut: true }, 'Logged out successfully.');
}

module.exports = {
  register,
  login,
  refresh,
  me,
  logout,
};
