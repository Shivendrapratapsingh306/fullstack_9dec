const { Match, Message, Block, Notification } = require('../models');
const { AppError } = require('../utils/apiResponse');
const { containsProfanity, censorProfanity } = require('../utils/profanity');
const { scanMessageLinks } = require('../utils/urlScanner');

async function verifyMatchMembership(matchId, userId) {
  const match = await Match.findById(matchId);
  if (!match) throw new AppError('MATCH_NOT_FOUND', 'Match not found.', 404);
  const isParticipant = match.users.some((u) => String(u) === String(userId));
  if (!isParticipant) {
    throw new AppError('FORBIDDEN', 'You do not have access to this conversation.', 403);
  }
  if (match.closed) {
    throw new AppError('MATCH_CLOSED', 'This conversation is closed.', 403);
  }
  const peerId = match.users.find((u) => String(u) !== String(userId));
  const blocked = await Block.findOne({
    $or: [
      { blocker: userId, blocked: peerId },
      { blocker: peerId, blocked: userId },
    ],
  });
  if (blocked) {
    throw new AppError('MATCH_CLOSED', 'This conversation is unavailable.', 403);
  }
  return { match, peerId: String(peerId) };
}

async function sendChatMessage({ matchId, user, text, clientId, io }) {
  const { match, peerId } = await verifyMatchMembership(matchId, user._id);

  // Dedupe on clientId if retried on flaky network
  if (clientId) {
    const existing = await Message.findOne({
      matchId,
      from: user._id,
      clientId,
    });
    if (existing) {
      return { message: existing, deduped: true };
    }
  }

  const existingCount = await Message.countDocuments({ matchId });
  const linkCheck = scanMessageLinks(text, existingCount === 0);
  if (!linkCheck.ok) {
    throw new AppError('UNSAFE_LINK', linkCheck.reason, 400);
  }

  const cleanText = containsProfanity(text) ? censorProfanity(text) : text.trim();

  let msg;
  try {
    msg = await Message.create({
      matchId,
      from: user._id,
      text: cleanText,
      clientId: clientId || null,
      readBy: [user._id],
      createdAt: new Date(),
    });
  } catch (err) {
    if (err.code === 11000 && clientId) {
      const existing = await Message.findOne({ matchId, from: user._id, clientId });
      return { message: existing, deduped: true };
    }
    throw err;
  }

  match.lastMessageAt = msg.createdAt;
  match.lastMessagePreview = cleanText.slice(0, 80);
  await match.save();

  const payload = {
    _id: String(msg._id),
    matchId: String(matchId),
    from: String(user._id),
    text: msg.text,
    clientId: msg.clientId,
    readBy: msg.readBy.map(String),
    createdAt: msg.createdAt,
  };

  if (io) {
    io.to(`match:${matchId}`).emit('chat:message', payload);
    io.to(`user:${peerId}`).emit('chat:message', payload);
    const notif = await Notification.create({
      userId: peerId,
      type: 'MESSAGE',
      title: `New message from ${user.name}`,
      body: cleanText.slice(0, 70),
      link: `/chat/${matchId}`,
    });
    io.to(`user:${peerId}`).emit('notify', notif);
  }

  return { message: payload, deduped: false };
}

async function markMessagesRead({ matchId, userId, upToMessageId, io }) {
  const { match, peerId } = await verifyMatchMembership(matchId, userId);

  const filter = {
    matchId: match._id,
    from: { $ne: userId },
    readBy: { $ne: userId },
  };
  if (upToMessageId) {
    const boundary = await Message.findById(upToMessageId).select('createdAt');
    if (boundary) {
      filter.createdAt = { $lte: boundary.createdAt };
    }
  }

  await Message.updateMany(filter, { $addToSet: { readBy: userId } });

  if (io) {
    io.to(`match:${matchId}`).emit('chat:read', {
      matchId: String(matchId),
      userId: String(userId),
      upToMessageId: upToMessageId || null,
    });
    io.to(`user:${peerId}`).emit('chat:read', {
      matchId: String(matchId),
      userId: String(userId),
      upToMessageId: upToMessageId || null,
    });
  }
}

module.exports = {
  verifyMatchMembership,
  sendChatMessage,
  markMessagesRead,
};
