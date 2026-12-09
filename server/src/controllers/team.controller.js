const { Team, Invite, JoinRequest, Event } = require('../models');
const { AppError, sendSuccess } = require('../utils/apiResponse');
const teamService = require('../services/team.service');
const { invalidateEventDeckCache } = require('../services/deck.service');

async function createTeam(req, res, next) {
  try {
    const team = await teamService.createTeam({
      user: req.user,
      ...req.body,
    });
    return sendSuccess(res, team, `Team ${team.name} created!`, 201);
  } catch (err) {
    return next(err);
  }
}

async function getMyTeamsAndInvites(req, res, next) {
  try {
    // Expire stale pending invites
    await Invite.updateMany(
      { userId: req.user._id, status: 'PENDING', expiresAt: { $lte: new Date() } },
      { $set: { status: 'EXPIRED' } }
    );

    const [teams, invites] = await Promise.all([
      Team.find({ 'members.userId': req.user._id })
        .populate('eventId', 'name slug teamDeadline teamMin teamMax')
        .populate('members.userId', 'name username photoUrl roles headline')
        .sort({ createdAt: -1 })
        .lean(),
      Invite.find({ userId: req.user._id, status: 'PENDING' })
        .populate('teamId', 'name openRoles maxSize members status')
        .populate('invitedBy', 'name username photoUrl')
        .populate('eventId', 'name teamDeadline')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return sendSuccess(res, { teams, invites });
  } catch (err) {
    return next(err);
  }
}

async function getTeam(req, res, next) {
  try {
    const team = await Team.findById(req.params.id)
      .populate('eventId', 'name slug teamDeadline teamMin teamMax')
      .populate('captainId', 'name username photoUrl')
      .populate('members.userId', 'name username photoUrl headline roles skills')
      .lean();
    if (!team) {
      return next(new AppError('TEAM_NOT_FOUND', 'Team not found.', 404));
    }

    const eventDoc = await Event.findById(team.eventId._id || team.eventId).lean();
    await teamService.syncDeadlineLock(eventDoc);

    const isCaptain = String(team.captainId._id || team.captainId) === String(req.user._id);
    const isMember = (team.members || []).some(
      (m) => String(m.userId._id || m.userId) === String(req.user._id)
    );

    let invites = [];
    let joinRequests = [];
    if (isCaptain) {
      [invites, joinRequests] = await Promise.all([
        Invite.find({ teamId: team._id })
          .populate('userId', 'name username photoUrl roles')
          .sort({ createdAt: -1 })
          .lean(),
        JoinRequest.find({ teamId: team._id, status: 'PENDING' })
          .populate('userId', 'name username photoUrl headline roles skills')
          .sort({ createdAt: -1 })
          .lean(),
      ]);
    }

    return sendSuccess(res, {
      team,
      isCaptain,
      isMember,
      invites,
      joinRequests,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateTeam(req, res, next) {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) return next(new AppError('TEAM_NOT_FOUND', 'Team not found.', 404));
    if (String(team.captainId) !== String(req.user._id)) {
      return next(new AppError('FORBIDDEN', 'Only the captain can edit the team.', 403));
    }
    if (team.status === 'LOCKED') {
      return next(new AppError('TEAM_LOCKED', 'Team is locked after deadline.', 409));
    }

    if (req.body.name !== undefined) team.name = req.body.name;
    if (req.body.description !== undefined) team.description = req.body.description;
    if (req.body.openRoles !== undefined) team.openRoles = req.body.openRoles;

    await team.save();
    invalidateEventDeckCache(team.eventId);
    return sendSuccess(res, team, 'Team updated.');
  } catch (err) {
    return next(err);
  }
}

async function inviteToTeam(req, res, next) {
  try {
    const io = req.app.get('io');
    const invite = await teamService.inviteToTeam({
      user: req.user,
      teamId: req.params.id,
      inviteeId: req.body.userId,
      role: req.body.role,
      io,
    });
    return sendSuccess(res, invite, 'Invite sent!', 201);
  } catch (err) {
    return next(err);
  }
}

async function respondToInvite(req, res, next) {
  try {
    const io = req.app.get('io');
    const result = await teamService.respondToInvite({
      user: req.user,
      inviteId: req.params.id,
      action: req.body.action,
      io,
    });
    return sendSuccess(
      res,
      result,
      req.body.action === 'ACCEPT' ? 'Joined team!' : 'Invite declined.'
    );
  } catch (err) {
    return next(err);
  }
}

async function createJoinRequest(req, res, next) {
  try {
    const io = req.app.get('io');
    const joinReq = await teamService.createJoinRequest({
      user: req.user,
      teamId: req.params.id,
      role: req.body.role,
      message: req.body.message,
      io,
    });
    return sendSuccess(res, joinReq, 'Join request sent to team captain.', 201);
  } catch (err) {
    return next(err);
  }
}

async function respondToJoinRequest(req, res, next) {
  try {
    const io = req.app.get('io');
    const result = await teamService.respondToJoinRequest({
      user: req.user,
      requestId: req.params.id,
      action: req.body.action,
      io,
    });
    return sendSuccess(
      res,
      result,
      req.body.action === 'ACCEPT' ? 'Builder added to team!' : 'Request declined.'
    );
  } catch (err) {
    return next(err);
  }
}

async function leaveTeam(req, res, next) {
  try {
    const io = req.app.get('io');
    const result = await teamService.leaveTeam({
      user: req.user,
      teamId: req.params.id,
      io,
    });
    return sendSuccess(res, result, result.dissolved ? 'Team dissolved.' : 'Left team.');
  } catch (err) {
    return next(err);
  }
}

async function transferCaptain(req, res, next) {
  try {
    const io = req.app.get('io');
    const team = await teamService.transferCaptain({
      user: req.user,
      teamId: req.params.id,
      newCaptainId: req.body.newCaptainId,
      io,
    });
    return sendSuccess(res, team, 'Captaincy transferred.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createTeam,
  getMyTeamsAndInvites,
  getTeam,
  updateTeam,
  inviteToTeam,
  respondToInvite,
  createJoinRequest,
  respondToJoinRequest,
  leaveTeam,
  transferCaptain,
};
