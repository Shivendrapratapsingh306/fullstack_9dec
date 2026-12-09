const express = require('express');
const teamCtrl = require('../controllers/team.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  createTeamSchema,
  updateTeamSchema,
  createInviteSchema,
  createJoinRequestSchema,
  transferCaptainSchema,
} = require('../validators/team.validator');

const router = express.Router();

router.use(authenticate, requireRole('BUILDER'));

router.get('/mine', teamCtrl.getMyTeamsAndInvites);
router.post('/', validate(createTeamSchema), teamCtrl.createTeam);
router.get('/:id', teamCtrl.getTeam);
router.patch('/:id', validate(updateTeamSchema), teamCtrl.updateTeam);
router.post('/:id/invites', validate(createInviteSchema), teamCtrl.inviteToTeam);
router.post('/:id/requests', validate(createJoinRequestSchema), teamCtrl.createJoinRequest);
router.post('/:id/leave', teamCtrl.leaveTeam);
router.post('/:id/transfer-captain', validate(transferCaptainSchema), teamCtrl.transferCaptain);

module.exports = router;
