const express = require('express');
const orgCtrl = require('../controllers/org.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { createAnnouncementSchema } = require('../validators/event.validator');

const router = express.Router();

router.use(authenticate, requireRole('ORGANISER', 'ADMIN'));

router.get('/events', orgCtrl.listOrgEvents);
router.get('/events/:id/stats', orgCtrl.getEventStats);
router.get('/events/:id/export.csv', orgCtrl.exportTeamsCsv);
router.post(
  '/events/:id/announcements',
  validate(createAnnouncementSchema),
  orgCtrl.broadcastAnnouncement
);

module.exports = router;
