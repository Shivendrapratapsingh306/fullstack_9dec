const { Block } = require('../models');
const { sendSuccess } = require('../utils/apiResponse');
const safetyService = require('../services/safety.service');

async function createReport(req, res, next) {
  try {
    const report = await safetyService.createReport({
      fromUserId: req.user._id,
      against: req.body.against,
      eventId: req.body.eventId,
      reason: req.body.reason,
      details: req.body.details,
    });
    return sendSuccess(res, report, 'Safety report submitted to moderators.', 201);
  } catch (err) {
    return next(err);
  }
}

async function blockUser(req, res, next) {
  try {
    const result = await safetyService.blockUser({
      blockerId: req.user._id,
      blockedId: req.body.userId,
    });
    return sendSuccess(res, result, 'User blocked. They will no longer appear in your deck or chats.');
  } catch (err) {
    return next(err);
  }
}

async function listMyBlocks(req, res, next) {
  try {
    const blocks = await Block.find({ blocker: req.user._id })
      .populate('blocked', 'name username photoUrl')
      .lean();
    return sendSuccess(res, blocks);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createReport,
  blockUser,
  listMyBlocks,
};
