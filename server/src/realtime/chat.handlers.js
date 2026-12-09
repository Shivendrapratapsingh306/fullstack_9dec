const { verifyMatchMembership, sendChatMessage, markMessagesRead } = require('../services/chat.service');

function registerChatHandlers(io, socket) {
  const user = socket.user;

  socket.on('match:join', async ({ matchId } = {}, ack) => {
    try {
      if (!matchId) return ack?.({ ok: false, error: 'matchId required' });
      await verifyMatchMembership(matchId, user._id);
      socket.join(`match:${matchId}`);
      ack?.({ ok: true });
    } catch (err) {
      ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('match:leave', ({ matchId } = {}) => {
    if (matchId) socket.leave(`match:${matchId}`);
  });

  socket.on('chat:message', async ({ matchId, text, clientId } = {}, ack) => {
    try {
      if (!matchId || !text || !text.trim()) {
        return ack?.({ ok: false, error: 'Invalid message payload' });
      }
      const res = await sendChatMessage({
        matchId,
        user,
        text: text.trim(),
        clientId,
        io,
      });
      ack?.({ ok: true, message: res.message, deduped: res.deduped });
    } catch (err) {
      ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('chat:typing', async ({ matchId, isTyping = true } = {}) => {
    try {
      if (!matchId) return;
      const { peerId } = await verifyMatchMembership(matchId, user._id);
      const payload = {
        matchId: String(matchId),
        userId: String(user._id),
        name: user.name,
        isTyping: Boolean(isTyping),
      };
      socket.to(`match:${matchId}`).emit('chat:typing', payload);
      io.to(`user:${peerId}`).emit('chat:typing', payload);
    } catch {
      // Ignore unauthorized typing pings
    }
  });

  socket.on('chat:read', async ({ matchId, upToMessageId } = {}, ack) => {
    try {
      if (!matchId) return ack?.({ ok: false });
      await markMessagesRead({
        matchId,
        userId: user._id,
        upToMessageId,
        io,
      });
      ack?.({ ok: true });
    } catch (err) {
      ack?.({ ok: false, error: err.message });
    }
  });
}

module.exports = { registerChatHandlers };
