const express = require('express');
const authRoutes = require('./auth.routes');
const profileRoutes = require('./profile.routes');
const eventRoutes = require('./event.routes');
const matchRoutes = require('./match.routes');
const teamRoutes = require('./team.routes');
const orgRoutes = require('./org.routes');
const adminRoutes = require('./admin.routes');

const skillCtrl = require('../controllers/skill.controller');
const profileCtrl = require('../controllers/profile.controller');
const swipeCtrl = require('../controllers/swipe.controller');
const teamCtrl = require('../controllers/team.controller');
const safetyCtrl = require('../controllers/safety.controller');
const notifCtrl = require('../controllers/notification.controller');

const { authenticate, optionalAuth } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { reportRateLimiter } = require('../middlewares/rateLimit.middleware');
const { respondSchema } = require('../validators/team.validator');
const { createReportSchema, blockUserSchema } = require('../validators/safety.validator');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', timestamp: new Date().toISOString() } });
});

router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.get('/users/:username', optionalAuth, profileCtrl.getPublicProfile);
router.get('/skills', skillCtrl.listSkills);
router.use('/events', eventRoutes);
router.post('/swipes/undo', authenticate, requireRole('BUILDER'), swipeCtrl.undoSwipe);
router.use('/matches', matchRoutes);
router.use('/teams', teamRoutes);

router.post('/invites/:id/respond', authenticate, requireRole('BUILDER'), validate(respondSchema), teamCtrl.respondToInvite);
router.post('/requests/:id/respond', authenticate, requireRole('BUILDER'), validate(respondSchema), teamCtrl.respondToJoinRequest);

router.post('/reports', authenticate, requireRole('BUILDER'), reportRateLimiter, validate(createReportSchema), safetyCtrl.createReport);
router.post('/blocks', authenticate, requireRole('BUILDER'), validate(blockUserSchema), safetyCtrl.blockUser);
router.get('/blocks', authenticate, requireRole('BUILDER'), safetyCtrl.listMyBlocks);

router.get('/notifications', authenticate, notifCtrl.listNotifications);
router.patch('/notifications/read-all', authenticate, notifCtrl.markAllRead);

router.use('/org', orgRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
