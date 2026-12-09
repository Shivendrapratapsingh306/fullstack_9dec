const { Notification } = require('../models');
const { sendSuccess, parsePagination, paginatedResult } = require('../utils/apiResponse');

async function listNotifications(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const [items, total, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments({ userId: req.user._id }),
      Notification.countDocuments({ userId: req.user._id, read: false }),
    ]);

    return sendSuccess(res, {
      ...paginatedResult(items, total, page, limit),
      unreadCount,
    });
  } catch (err) {
    return next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    await Notification.updateMany(
      { userId: req.user._id, read: false },
      { $set: { read: true } }
    );
    return sendSuccess(res, { readAll: true });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listNotifications,
  markAllRead,
};
