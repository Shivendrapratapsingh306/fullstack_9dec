const express = require('express');
const matchCtrl = require('../controllers/match.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { messageRateLimiter } = require('../middlewares/rateLimit.middleware');
const { sendMessageSchema } = require('../validators/swipe.validator');

const router = express.Router();

router.use(authenticate, requireRole('BUILDER'));

router.get('/', matchCtrl.listMatches);
router.get('/:id', matchCtrl.getMatchDetail);
router.get('/:id/messages', matchCtrl.getMatchMessages);
router.post('/:id/messages', messageRateLimiter, validate(sendMessageSchema), matchCtrl.postMatchMessage);

module.exports = router;
