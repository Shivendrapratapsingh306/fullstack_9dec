const { Notification } = require('../models');

async function emitNotification(io, userId, payload) {
  const notif = await Notification.create({
    userId,
    type: payload.type || 'ANNOUNCEMENT',
    title: payload.title,
    body: payload.body,
    link: payload.link || '',
  });
  if (io) {
    io.to(`user:${userId}`).emit('notify', notif);
  }
  return notif;
}

module.exports = { emitNotification };
