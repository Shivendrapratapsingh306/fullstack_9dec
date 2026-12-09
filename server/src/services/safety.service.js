const { Block, Match, Report, User } = require('../models');
const { AppError } = require('../utils/apiResponse');
const { invalidateUserDeckCache } = require('./deck.service');

async function blockUser({ blockerId, blockedId }) {
  if (String(blockerId) === String(blockedId)) {
    throw new AppError('INVALID_BLOCK', 'You cannot block yourself.', 400);
  }
  const target = await User.findById(blockedId).select('_id');
  if (!target) {
    throw new AppError('USER_NOT_FOUND', 'User not found.', 404);
  }

  await Block.updateOne(
    { blocker: blockerId, blocked: blockedId },
    { $setOnInsert: { blocker: blockerId, blocked: blockedId } },
    { upsert: true }
  );

  // Close any shared matches so chat immediately locks and disappears for both
  const a = String(blockerId);
  const b = String(blockedId);
  await Match.updateMany(
    { users: { $all: [a, b] } },
    { $set: { closed: true } }
  );

  invalidateUserDeckCache(blockerId);
  invalidateUserDeckCache(blockedId);

  return { blocked: true };
}

async function createReport({ fromUserId, against, eventId, reason, details }) {
  if (String(fromUserId) === String(against)) {
    throw new AppError('INVALID_REPORT', 'You cannot report yourself.', 400);
  }
  const target = await User.findById(against).select('_id');
  if (!target) {
    throw new AppError('USER_NOT_FOUND', 'Reported user not found.', 404);
  }

  const report = await Report.create({
    from: fromUserId,
    against,
    eventId: eventId || null,
    reason,
    details: details || '',
  });
  return report;
}

module.exports = {
  blockUser,
  createReport,
};
