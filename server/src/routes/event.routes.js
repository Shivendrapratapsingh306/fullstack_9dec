const express = require('express');
const eventCtrl = require('../controllers/event.controller');
const deckCtrl = require('../controllers/deck.controller');
const swipeCtrl = require('../controllers/swipe.controller');
const { authenticate, optionalAuth } = require('../middlewares/auth.middleware');
const { requireRole, requireApprovedOrganiser } = require('../middlewares/role.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { swipeRateLimiter } = require('../middlewares/rateLimit.middleware');
const { createEventSchema, joinEventSchema } = require('../validators/event.validator');
const { swipeSchema } = require('../validators/swipe.validator');

const router = express.Router();

router.get('/', optionalAuth, eventCtrl.listEvents);
router.post('/', authenticate, requireApprovedOrganiser, validate(createEventSchema), eventCtrl.createEvent);
router.get('/:id', optionalAuth, eventCtrl.getEvent);
router.post('/:id/join', authenticate, requireRole('BUILDER'), validate(joinEventSchema), eventCtrl.joinEvent);
router.post('/:id/leave', authenticate, requireRole('BUILDER'), eventCtrl.leaveEvent);
router.get('/:id/deck', authenticate, requireRole('BUILDER'), deckCtrl.getDeck);
router.post('/:id/swipes', authenticate, requireRole('BUILDER'), swipeRateLimiter, validate(swipeSchema), swipeCtrl.createSwipe);

module.exports = router;
