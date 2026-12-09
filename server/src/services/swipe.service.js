const env = require('../config/env');
const {
  Event,
  User,
  Swipe,
  Match,
  Block,
  Team,
  JoinRequest,
  Notification,
} = require('../models');
const { AppError } = require('../utils/apiResponse');
const { invalidateUserDeckCache, invalidateEventDeckCache } = require('./deck.service');

function buildPairKey(eventId, userA, userB) {
  const sorted = [String(userA), String(userB)].sort();
  return { sorted, pairKey: `${eventId}_${sorted[0]}_${sorted[1]}` };
}

/**
 * Processes an idempotent swipe (LIKE | PASS | SUPER) on a USER or TEAM card.
 * Guarantees exactly-once Match creation under concurrency via unique pairKey.
 */
async function processSwipe({ user, eventId, targetType, targetId, action, io }) {
  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError('EVENT_NOT_FOUND', 'Hackathon event not found.', 404);
  }

  if (Date.now() > new Date(event.teamDeadline).getTime()) {
    throw new AppError(
      'EVENT_DEADLINE_PASSED',
      'Team formation deadline has passed for this hackathon.',
      409
    );
  }

  if (user.completeness < 60) {
    throw new AppError(
      'PROFILE_INCOMPLETE',
      `Complete at least 60% of your profile to start swiping (currently ${user.completeness}%).`,
      403
    );
  }

  const isParticipant = (event.participants || []).some(
    (p) => String(p.userId) === String(user._id)
  );
  if (!isParticipant) {
    throw new AppError('NOT_EVENT_PARTICIPANT', 'Join this hackathon before swiping.', 403);
  }

  if (targetType === 'USER' && String(targetId) === String(user._id)) {
    throw new AppError('INVALID_TARGET', 'You cannot swipe on yourself.', 400);
  }

  // Daily swipe rate limit
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const dailyCount = await Swipe.countDocuments({
    fromUser: user._id,
    createdAt: { $gte: dayAgo },
  });
  if (dailyCount >= env.dailySwipeLimit) {
    throw new AppError(
      'DAILY_SWIPE_LIMIT',
      `Daily swipe limit of ${env.dailySwipeLimit} reached. Come back tomorrow!`,
      429
    );
  }

  // Upsert swipe atomically / idempotently
  let existingSwipe = await Swipe.findOne({
    eventId,
    fromUser: user._id,
    targetType,
    targetId,
  });

  if (existingSwipe) {
    if (existingSwipe.action === action) {
      // Idempotent retry: return existing match if any
      if (targetType === 'USER' && (action === 'LIKE' || action === 'SUPER')) {
        const { pairKey } = buildPairKey(eventId, user._id, targetId);
        const existingMatch = await Match.findOne({ pairKey });
        return {
          matched: Boolean(existingMatch),
          matchId: existingMatch ? String(existingMatch._id) : null,
          idempotent: true,
        };
      }
      return { matched: false, matchId: null, idempotent: true };
    }
    existingSwipe.action = action;
    await existingSwipe.save();
  } else {
    try {
      existingSwipe = await Swipe.create({
        eventId,
        fromUser: user._id,
        targetType,
        targetId,
        action,
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }

  invalidateUserDeckCache(user._id);

  // USER swipe branch
  if (targetType === 'USER') {
    const targetUser = await User.findById(targetId).select(
      'name username photoUrl headline roles isBanned'
    );
    if (!targetUser || targetUser.isBanned) {
      throw new AppError('TARGET_UNAVAILABLE', 'Builder profile is unavailable.', 404);
    }

    const blocked = await Block.findOne({
      $or: [
        { blocker: user._id, blocked: targetId },
        { blocker: targetId, blocked: user._id },
      ],
    });
    if (blocked) {
      throw new AppError('USER_BLOCKED', 'Cannot interact with a blocked user.', 403);
    }

    if (action === 'PASS') {
      return { matched: false, matchId: null };
    }

    // P2 LEARN-1: update roleAffinity on viewer
    if (Array.isArray(targetUser.roles) && targetUser.roles.length > 0) {
      const incObj = {};
      for (const r of targetUser.roles) {
        incObj[`roleAffinity.${r}`] = action === 'SUPER' ? 2 : 1;
      }
      User.updateOne({ _id: user._id }, { $inc: incObj }).catch(() => {});
    }

    if (action === 'SUPER') {
      const notif = await Notification.create({
        userId: targetId,
        type: 'SUPER_LIKE',
        title: `${user.name} super-liked you!`,
        body: `They want to team up in ${event.name}. Open the deck to respond.`,
        link: `/events/${eventId}/swipe`,
      });
      if (io) {
        io.to(`user:${targetId}`).emit('notify', notif);
      }
    }

    // Check reverse LIKE or SUPER
    const reverseLike = await Swipe.findOne({
      eventId,
      fromUser: targetId,
      targetType: 'USER',
      targetId: user._id,
      action: { $in: ['LIKE', 'SUPER'] },
    });

    if (!reverseLike) {
      return { matched: false, matchId: null, superSent: action === 'SUPER' };
    }

    const { sorted, pairKey } = buildPairKey(eventId, user._id, targetId);
    const isSuper = action === 'SUPER' || reverseLike.action === 'SUPER';
    const superBy =
      action === 'SUPER' ? user._id : reverseLike.action === 'SUPER' ? targetId : null;

    let matchDoc;
    let createdHere = false;
    try {
      matchDoc = await Match.create({
        eventId,
        users: sorted,
        pairKey,
        isSuper,
        superBy,
      });
      createdHere = true;
    } catch (err) {
      if (err.code === 11000) {
        // Race condition handled: match already inserted by concurrent request
        matchDoc = await Match.findOne({ pairKey });
      } else {
        throw err;
      }
    }

    if (createdHere && matchDoc) {
      const [notifA, notifB] = await Notification.create([
        {
          userId: user._id,
          type: 'MATCH',
          title: `It's a match with ${targetUser.name}!`,
          body: `Start chatting and form your team for ${event.name}.`,
          link: `/chat/${matchDoc._id}`,
        },
        {
          userId: targetId,
          type: 'MATCH',
          title: `It's a match with ${user.name}!`,
          body: `Start chatting and form your team for ${event.name}.`,
          link: `/chat/${matchDoc._id}`,
        },
      ]);

      if (io) {
        io.to(`user:${user._id}`).emit('match:new', {
          matchId: String(matchDoc._id),
          user: {
            id: String(targetUser._id),
            name: targetUser.name,
            username: targetUser.username,
            photoUrl: targetUser.photoUrl,
            headline: targetUser.headline,
            roles: targetUser.roles,
          },
        });
        io.to(`user:${targetId}`).emit('match:new', {
          matchId: String(matchDoc._id),
          user: {
            id: String(user._id),
            name: user.name,
            username: user.username,
            photoUrl: user.photoUrl,
            headline: user.headline,
            roles: user.roles,
          },
        });
        io.to(`user:${user._id}`).emit('notify', notifA);
        io.to(`user:${targetId}`).emit('notify', notifB);
      }
    }

    return {
      matched: true,
      matchId: String(matchDoc._id),
      peer: {
        id: String(targetUser._id),
        name: targetUser.name,
        username: targetUser.username,
        photoUrl: targetUser.photoUrl,
        headline: targetUser.headline,
        roles: targetUser.roles,
      },
    };
  }

  // TEAM swipe branch (TEAM-2)
  if (action === 'PASS') {
    return { matched: false, matchId: null };
  }

  const team = await Team.findById(targetId);
  if (!team || String(team.eventId) !== String(eventId)) {
    throw new AppError('TEAM_NOT_FOUND', 'Team not found in this event.', 404);
  }
  if (team.status !== 'OPEN' || team.members.length >= team.maxSize) {
    throw new AppError('TEAM_FULL', 'This team is no longer accepting members.', 409);
  }

  const alreadyInEventTeam = await Team.findOne({
    eventId,
    'members.userId': user._id,
  });
  if (alreadyInEventTeam) {
    throw new AppError('ALREADY_IN_TEAM', 'You are already part of a team in this hackathon.', 409);
  }

  const matchingRole =
    (user.roles || []).find((r) => (team.openRoles || []).includes(r)) ||
    (team.openRoles || [])[0] ||
    (user.roles || [])[0] ||
    'FULLSTACK';

  const existingReq = await JoinRequest.findOne({
    teamId: team._id,
    userId: user._id,
    status: 'PENDING',
  });
  if (!existingReq) {
    await JoinRequest.create({
      eventId,
      teamId: team._id,
      userId: user._id,
      role: matchingRole,
      message: `Swiped right from the ${event.name} deck!`,
    });

    const notif = await Notification.create({
      userId: team.captainId,
      type: 'JOIN_REQUEST',
      title: `${user.name} wants to join ${team.name}`,
      body: `Requested role: ${matchingRole}. Review in your team dashboard.`,
      link: `/teams/${team._id}`,
    });
    if (io) {
      io.to(`user:${team.captainId}`).emit('team:updated', { teamId: String(team._id) });
      io.to(`user:${team.captainId}`).emit('notify', notif);
    }
  }

  invalidateEventDeckCache(eventId);
  return { matched: false, joinRequested: true, teamId: String(team._id) };
}

/**
 * Undoes the user's most recent PASS swipe (limited to 1 undo per 24h).
 */
async function undoLastPass({ user }) {
  if (user.lastUndoAt) {
    const msSince = Date.now() - new Date(user.lastUndoAt).getTime();
    if (msSince < 24 * 60 * 60 * 1000) {
      throw new AppError(
        'UNDO_QUOTA_EXCEEDED',
        'You can only undo 1 pass per day.',
        429
      );
    }
  }

  const lastPass = await Swipe.findOne({
    fromUser: user._id,
    action: 'PASS',
  }).sort({ createdAt: -1 });

  if (!lastPass) {
    throw new AppError('NO_PASS_TO_UNDO', 'No recent pass swipe found to undo.', 404);
  }

  await Swipe.deleteOne({ _id: lastPass._id });
  user.lastUndoAt = new Date();
  await user.save();

  invalidateUserDeckCache(user._id);

  return {
    undoneSwipeId: String(lastPass._id),
    eventId: String(lastPass.eventId),
    targetType: lastPass.targetType,
    targetId: String(lastPass.targetId),
  };
}

module.exports = {
  processSwipe,
  undoLastPass,
  buildPairKey,
};
