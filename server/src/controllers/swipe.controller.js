const { sendSuccess } = require('../utils/apiResponse');
const swipeService = require('../services/swipe.service');

async function createSwipe(req, res, next) {
  try {
    const io = req.app.get('io');
    const result = await swipeService.processSwipe({
      user: req.user,
      eventId: req.params.id,
      targetType: req.body.targetType,
      targetId: req.body.targetId,
      action: req.body.action,
      io,
    });
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

async function undoSwipe(req, res, next) {
  try {
    const result = await swipeService.undoLastPass({ user: req.user });
    return sendSuccess(res, result, 'Last pass undone. Card returned to your deck.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createSwipe,
  undoSwipe,
};
