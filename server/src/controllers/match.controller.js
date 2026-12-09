const { Match, Message, Block, Team } = require('../models');
const { AppError, sendSuccess, parsePagination, paginatedResult } = require('../utils/apiResponse');
const { verifyMatchMembership, sendChatMessage, markMessagesRead } = require('../services/chat.service');

async function listMatches(req, res, next) {
  try {
    const { page, limit, skip, search } = parsePagination(req.query);

    const blocks = await Block.find({
      $or: [{ blocker: req.user._id }, { blocked: req.user._id }],
    }).lean();
    const blockedIds = new Set(
      blocks.map((b) =>
        String(b.blocker) === String(req.user._id) ? String(b.blocked) : String(b.blocker)
      )
    );

    const rawMatches = await Match.find({
      users: req.user._id,
      closed: false,
    })
      .populate('eventId', 'name slug teamDeadline')
      .populate(
        'users',
        'name username photoUrl headline roles topSkills skills links college city isBanned'
      )
      .sort({ lastMessageAt: -1, createdAt: -1 })
      .lean();

    const filtered = [];
    for (const m of rawMatches) {
      const peer = (m.users || []).find((u) => String(u._id) !== String(req.user._id));
      if (!peer || peer.isBanned || blockedIds.has(String(peer._id))) continue;
      if (search) {
        const q = search.toLowerCase();
        const hit =
          peer.name.toLowerCase().includes(q) ||
          peer.username.toLowerCase().includes(q) ||
          (peer.headline || '').toLowerCase().includes(q) ||
          (m.eventId?.name || '').toLowerCase().includes(q);
        if (!hit) continue;
      }
      filtered.push({ m, peer });
    }

    const total = filtered.length;
    const paged = filtered.slice(skip, skip + limit);
    const matchIds = paged.map((x) => x.m._id);

    const unreadCounts = await Message.aggregate([
      {
        $match: {
          matchId: { $in: matchIds },
          from: { $ne: req.user._id },
          readBy: { $ne: req.user._id },
        },
      },
      { $group: { _id: '$matchId', count: { $sum: 1 } } },
    ]);
    const unreadMap = new Map(unreadCounts.map((u) => [String(u._id), u.count]));

    const items = paged.map(({ m, peer }) => ({
      _id: String(m._id),
      event: m.eventId,
      peer: {
        _id: String(peer._id),
        name: peer.name,
        username: peer.username,
        photoUrl: peer.photoUrl,
        headline: peer.headline,
        roles: peer.roles,
        college: peer.college,
        city: peer.city,
        links: peer.links, // Unlocked on match!
      },
      isSuper: m.isSuper,
      lastMessageAt: m.lastMessageAt,
      lastMessagePreview: m.lastMessagePreview,
      unreadCount: unreadMap.get(String(m._id)) || 0,
      createdAt: m.createdAt,
    }));

    return sendSuccess(res, paginatedResult(items, total, page, limit));
  } catch (err) {
    return next(err);
  }
}

async function getMatchDetail(req, res, next) {
  try {
    const { match, peerId } = await verifyMatchMembership(req.params.id, req.user._id);
    await match.populate([
      { path: 'eventId', select: 'name slug teamDeadline teamMin teamMax' },
      {
        path: 'users',
        select:
          'name username photoUrl headline whatToBuild roles skills interests availability college city links experienceLevel',
      },
    ]);

    const peer = match.users.find((u) => String(u._id) === peerId);
    const [myTeam, peerTeam] = await Promise.all([
      Team.findOne({ eventId: match.eventId._id, 'members.userId': req.user._id })
        .select('_id name captainId members maxSize openRoles status')
        .lean(),
      Team.findOne({ eventId: match.eventId._id, 'members.userId': peerId })
        .select('_id name')
        .lean(),
    ]);

    return sendSuccess(res, {
      _id: String(match._id),
      event: match.eventId,
      peer,
      isSuper: match.isSuper,
      myTeam,
      peerInTeam: Boolean(peerTeam),
    });
  } catch (err) {
    return next(err);
  }
}

async function getMatchMessages(req, res, next) {
  try {
    const { match } = await verifyMatchMembership(req.params.id, req.user._id);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));

    const query = { matchId: match._id };
    if (req.query.cursor) {
      const cursorDate = new Date(req.query.cursor);
      if (!Number.isNaN(cursorDate.getTime())) {
        query.createdAt = { $lt: cursorDate };
      }
    }

    const docs = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = docs.length > limit;
    const sliced = hasMore ? docs.slice(0, limit) : docs;
    const items = sliced.reverse().map((m) => ({
      _id: String(m._id),
      matchId: String(m.matchId),
      from: String(m.from),
      text: m.text,
      clientId: m.clientId,
      readBy: (m.readBy || []).map(String),
      createdAt: m.createdAt,
    }));

    const nextCursor = hasMore ? sliced[sliced.length - 1].createdAt.toISOString() : null;

    // Mark unread messages from peer as read on fetch
    const io = req.app.get('io');
    markMessagesRead({
      matchId: match._id,
      userId: req.user._id,
      io,
    }).catch(() => {});

    return sendSuccess(res, { items, nextCursor });
  } catch (err) {
    return next(err);
  }
}

async function postMatchMessage(req, res, next) {
  try {
    const io = req.app.get('io');
    const result = await sendChatMessage({
      matchId: req.params.id,
      user: req.user,
      text: req.body.text,
      clientId: req.body.clientId,
      io,
    });
    return sendSuccess(res, result, undefined, result.deduped ? 200 : 201);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listMatches,
  getMatchDetail,
  getMatchMessages,
  postMatchMessage,
};
