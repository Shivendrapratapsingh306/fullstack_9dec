const {
  Event,
  Team,
  Invite,
  JoinRequest,
  Match,
  Block,
  Notification,
} = require('../models');
const { AppError } = require('../utils/apiResponse');
const { invalidateEventDeckCache } = require('./deck.service');

async function syncDeadlineLock(event) {
  if (!event) return false;
  const expired = Date.now() > new Date(event.teamDeadline).getTime();
  if (expired) {
    await Team.updateMany(
      { eventId: event._id, status: { $ne: 'LOCKED' } },
      { $set: { status: 'LOCKED' } }
    );
  }
  return expired;
}

async function createTeam({ user, eventId, name, description, captainRole, maxSize, openRoles }) {
  const event = await Event.findById(eventId);
  if (!event) throw new AppError('EVENT_NOT_FOUND', 'Hackathon event not found.', 404);

  if (await syncDeadlineLock(event)) {
    throw new AppError('EVENT_DEADLINE_PASSED', 'Team formation deadline has passed.', 409);
  }

  const isParticipant = (event.participants || []).some(
    (p) => String(p.userId) === String(user._id)
  );
  if (!isParticipant) {
    throw new AppError('NOT_EVENT_PARTICIPANT', 'Join the hackathon before creating a team.', 403);
  }

  const existingTeam = await Team.findOne({ eventId, 'members.userId': user._id });
  if (existingTeam) {
    throw new AppError('ALREADY_IN_TEAM', 'You are already in a team for this event.', 409);
  }

  const resolvedMax = Math.min(
    event.teamMax,
    Math.max(event.teamMin, maxSize || event.teamMax)
  );
  const role = captainRole || (user.roles && user.roles[0]) || 'FULLSTACK';

  const team = await Team.create({
    eventId,
    name,
    description,
    captainId: user._id,
    members: [{ userId: user._id, role, joinedAt: new Date() }],
    maxSize: resolvedMax,
    openRoles: (openRoles || []).filter((r) => r !== role),
    status: resolvedMax <= 1 ? 'FULL' : 'OPEN',
  });

  invalidateEventDeckCache(eventId);
  return team;
}

async function inviteToTeam({ user, teamId, inviteeId, role, io }) {
  const team = await Team.findById(teamId);
  if (!team) throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);

  const event = await Event.findById(team.eventId);
  if (await syncDeadlineLock(event)) {
    throw new AppError('EVENT_DEADLINE_PASSED', 'Team formation deadline has passed.', 409);
  }

  if (String(team.captainId) !== String(user._id)) {
    throw new AppError('FORBIDDEN', 'Only the team captain can send invites.', 403);
  }
  if (team.status !== 'OPEN' || team.members.length >= team.maxSize) {
    throw new AppError('TEAM_FULL', 'Team is already full or locked.', 409);
  }

  const blocked = await Block.findOne({
    $or: [
      { blocker: user._id, blocked: inviteeId },
      { blocker: inviteeId, blocked: user._id },
    ],
  });
  if (blocked) {
    throw new AppError('USER_BLOCKED', 'Cannot invite this user.', 403);
  }

  const alreadyMember = team.members.some((m) => String(m.userId) === String(inviteeId));
  if (alreadyMember) {
    throw new AppError('ALREADY_MEMBER', 'Builder is already in this team.', 409);
  }

  const inOtherTeam = await Team.findOne({
    eventId: team.eventId,
    'members.userId': inviteeId,
  });
  if (inOtherTeam) {
    throw new AppError('ALREADY_IN_TEAM', 'Builder is already in another team in this event.', 409);
  }

  // Must be matched in this event
  const pair = [String(user._id), String(inviteeId)].sort();
  const match = await Match.findOne({
    pairKey: `${team.eventId}_${pair[0]}_${pair[1]}`,
    closed: false,
  });
  if (!match) {
    throw new AppError(
      'MATCH_REQUIRED',
      'You can only invite builders you have matched with in this hackathon.',
      403
    );
  }

  const existingInvite = await Invite.findOne({
    teamId,
    userId: inviteeId,
    status: 'PENDING',
    expiresAt: { $gt: new Date() },
  });
  if (existingInvite) {
    throw new AppError('INVITE_PENDING', 'An active invite is already pending for this builder.', 409);
  }

  const invite = await Invite.create({
    eventId: team.eventId,
    teamId: team._id,
    userId: inviteeId,
    invitedBy: user._id,
    role,
    expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
  });

  const notif = await Notification.create({
    userId: inviteeId,
    type: 'INVITE',
    title: `Team invite from ${team.name}`,
    body: `${user.name} invited you to join ${team.name} as ${role}.`,
    link: `/teams/${team._id}`,
  });

  if (io) {
    io.to(`user:${inviteeId}`).emit('team:invite', {
      inviteId: String(invite._id),
      teamId: String(team._id),
      teamName: team.name,
      role,
    });
    io.to(`user:${inviteeId}`).emit('notify', notif);
  }

  return invite;
}

async function atomicJoinTeam({ teamId, eventId, userId, role }) {
  const existingInEvent = await Team.findOne({
    eventId,
    'members.userId': userId,
  });
  if (existingInEvent) {
    throw new AppError('ALREADY_IN_TEAM', 'You are already in a team for this event.', 409);
  }

  const updated = await Team.findOneAndUpdate(
    {
      _id: teamId,
      status: 'OPEN',
      'members.userId': { $ne: userId },
      $expr: { $lt: [{ $size: '$members' }, '$maxSize'] },
    },
    {
      $push: { members: { userId, role, joinedAt: new Date() } },
      $pull: { openRoles: role },
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError('TEAM_FULL', 'Team is already full, locked, or unavailable.', 409);
  }

  if (updated.members.length >= updated.maxSize && updated.status !== 'FULL') {
    await Team.updateOne(
      { _id: updated._id, status: 'OPEN' },
      { $set: { status: 'FULL' } }
    );
    updated.status = 'FULL';
  }

  invalidateEventDeckCache(eventId);
  return updated;
}

async function respondToInvite({ user, inviteId, action, io }) {
  const invite = await Invite.findById(inviteId);
  if (!invite) throw new AppError('INVITE_NOT_FOUND', 'Invite not found.', 404);
  if (String(invite.userId) !== String(user._id)) {
    throw new AppError('FORBIDDEN', 'This invite does not belong to you.', 403);
  }
  if (invite.status !== 'PENDING') {
    throw new AppError('INVITE_ALREADY_HANDLED', `Invite is already ${invite.status}.`, 409);
  }

  if (Date.now() > new Date(invite.expiresAt).getTime()) {
    invite.status = 'EXPIRED';
    await invite.save();
    throw new AppError('INVITE_EXPIRED', 'This invite expired after 48 hours.', 409);
  }

  const event = await Event.findById(invite.eventId);
  if (await syncDeadlineLock(event)) {
    throw new AppError('EVENT_DEADLINE_PASSED', 'Team formation deadline has passed.', 409);
  }

  if (action === 'DECLINE') {
    invite.status = 'DECLINED';
    await invite.save();
    return { invite, team: null };
  }

  const team = await atomicJoinTeam({
    teamId: invite.teamId,
    eventId: invite.eventId,
    userId: user._id,
    role: invite.role,
  });

  invite.status = 'ACCEPTED';
  await invite.save();

  // Decline/expire competing pending invites for same event
  await Invite.updateMany(
    { eventId: invite.eventId, userId: user._id, status: 'PENDING', _id: { $ne: invite._id } },
    { $set: { status: 'DECLINED' } }
  );

  const notif = await Notification.create({
    userId: team.captainId,
    type: 'TEAM_UPDATE',
    title: `${user.name} joined ${team.name}!`,
    body: `Your team now has ${team.members.length}/${team.maxSize} members.`,
    link: `/teams/${team._id}`,
  });

  if (io) {
    for (const m of team.members) {
      io.to(`user:${m.userId}`).emit('team:updated', { teamId: String(team._id) });
    }
    io.to(`user:${team.captainId}`).emit('notify', notif);
  }

  return { invite, team };
}

async function createJoinRequest({ user, teamId, role, message, io }) {
  const team = await Team.findById(teamId);
  if (!team) throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);

  const event = await Event.findById(team.eventId);
  if (await syncDeadlineLock(event)) {
    throw new AppError('EVENT_DEADLINE_PASSED', 'Team formation deadline has passed.', 409);
  }
  if (team.status !== 'OPEN' || team.members.length >= team.maxSize) {
    throw new AppError('TEAM_FULL', 'Team is currently full or locked.', 409);
  }

  const alreadyInTeam = await Team.findOne({
    eventId: team.eventId,
    'members.userId': user._id,
  });
  if (alreadyInTeam) {
    throw new AppError('ALREADY_IN_TEAM', 'You are already in a team for this event.', 409);
  }

  const existing = await JoinRequest.findOne({
    teamId,
    userId: user._id,
    status: 'PENDING',
  });
  if (existing) {
    throw new AppError('REQUEST_ALREADY_PENDING', 'You already requested to join this team.', 409);
  }

  const reqDoc = await JoinRequest.create({
    eventId: team.eventId,
    teamId,
    userId: user._id,
    role,
    message,
  });

  const notif = await Notification.create({
    userId: team.captainId,
    type: 'JOIN_REQUEST',
    title: `Join request for ${team.name}`,
    body: `${user.name} wants to join as ${role}.`,
    link: `/teams/${team._id}`,
  });

  if (io) {
    io.to(`user:${team.captainId}`).emit('team:updated', { teamId: String(team._id) });
    io.to(`user:${team.captainId}`).emit('notify', notif);
  }

  return reqDoc;
}

async function respondToJoinRequest({ user, requestId, action, io }) {
  const joinReq = await JoinRequest.findById(requestId);
  if (!joinReq) throw new AppError('REQUEST_NOT_FOUND', 'Join request not found.', 404);

  const team = await Team.findById(joinReq.teamId);
  if (!team) throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);

  if (String(team.captainId) !== String(user._id)) {
    throw new AppError('FORBIDDEN', 'Only the team captain can approve join requests.', 403);
  }
  if (joinReq.status !== 'PENDING') {
    throw new AppError('REQUEST_ALREADY_HANDLED', `Request already ${joinReq.status}.`, 409);
  }

  const event = await Event.findById(team.eventId);
  if (await syncDeadlineLock(event)) {
    throw new AppError('EVENT_DEADLINE_PASSED', 'Team formation deadline has passed.', 409);
  }

  if (action === 'DECLINE') {
    joinReq.status = 'DECLINED';
    await joinReq.save();
    return { request: joinReq, team };
  }

  const updatedTeam = await atomicJoinTeam({
    teamId: team._id,
    eventId: team.eventId,
    userId: joinReq.userId,
    role: joinReq.role,
  });

  joinReq.status = 'ACCEPTED';
  await joinReq.save();

  const notif = await Notification.create({
    userId: joinReq.userId,
    type: 'TEAM_UPDATE',
    title: `Welcome to ${updatedTeam.name}!`,
    body: `Your request to join as ${joinReq.role} was accepted.`,
    link: `/teams/${updatedTeam._id}`,
  });

  if (io) {
    io.to(`user:${joinReq.userId}`).emit('team:updated', { teamId: String(updatedTeam._id) });
    io.to(`user:${joinReq.userId}`).emit('notify', notif);
    io.to(`user:${team.captainId}`).emit('team:updated', { teamId: String(updatedTeam._id) });
  }

  return { request: joinReq, team: updatedTeam };
}

async function leaveTeam({ user, teamId, io }) {
  const team = await Team.findById(teamId);
  if (!team) throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);

  const event = await Event.findById(team.eventId);
  if (await syncDeadlineLock(event)) {
    throw new AppError('TEAM_LOCKED', 'Teams are locked after the hackathon deadline.', 409);
  }

  const isMember = team.members.some((m) => String(m.userId) === String(user._id));
  if (!isMember) {
    throw new AppError('NOT_TEAM_MEMBER', 'You are not a member of this team.', 403);
  }

  team.members = team.members.filter((m) => String(m.userId) !== String(user._id));

  if (team.members.length === 0) {
    await Invite.deleteMany({ teamId: team._id });
    await JoinRequest.deleteMany({ teamId: team._id });
    await Team.deleteOne({ _id: team._id });
    invalidateEventDeckCache(team.eventId);
    return { dissolved: true };
  }

  if (String(team.captainId) === String(user._id)) {
    team.captainId = team.members[0].userId;
  }
  if (team.status === 'FULL' && team.members.length < team.maxSize) {
    team.status = 'OPEN';
  }
  await team.save();
  invalidateEventDeckCache(team.eventId);

  if (io) {
    for (const m of team.members) {
      io.to(`user:${m.userId}`).emit('team:updated', { teamId: String(team._id) });
    }
  }
  return { dissolved: false, team };
}

async function transferCaptain({ user, teamId, newCaptainId, io }) {
  const team = await Team.findById(teamId);
  if (!team) throw new AppError('TEAM_NOT_FOUND', 'Team not found.', 404);
  if (String(team.captainId) !== String(user._id)) {
    throw new AppError('FORBIDDEN', 'Only the captain can transfer captaincy.', 403);
  }
  if (team.status === 'LOCKED') {
    throw new AppError('TEAM_LOCKED', 'Cannot transfer captaincy on a locked team.', 409);
  }
  const targetMember = team.members.find((m) => String(m.userId) === String(newCaptainId));
  if (!targetMember) {
    throw new AppError('NOT_TEAM_MEMBER', 'Selected user is not a member of this team.', 400);
  }

  team.captainId = newCaptainId;
  await team.save();

  if (io) {
    for (const m of team.members) {
      io.to(`user:${m.userId}`).emit('team:updated', { teamId: String(team._id) });
    }
  }
  return team;
}

module.exports = {
  syncDeadlineLock,
  createTeam,
  inviteToTeam,
  respondToInvite,
  createJoinRequest,
  respondToJoinRequest,
  leaveTeam,
  transferCaptain,
};
