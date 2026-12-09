const { sendSuccess } = require('../utils/apiResponse');
const deckService = require('../services/deck.service');

async function getDeck(req, res, next) {
  try {
    const result = await deckService.getDeck({
      user: req.user,
      eventId: req.params.id,
      cursor: req.query.cursor,
      filters: {
        role: req.query.role,
        minSkillLevel: req.query.minSkillLevel,
        availability: req.query.availability,
        mode: req.query.mode,
        includeCooldown: req.query.includeCooldown,
        type: req.query.type,
      },
    });
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

module.exports = { getDeck };
