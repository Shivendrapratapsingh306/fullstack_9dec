const mongoose = require('mongoose');
const { SWIPE_ACTIONS } = require('./constants');

const swipeSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['USER', 'TEAM'], required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    action: { type: String, enum: SWIPE_ACTIONS, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

// Idempotent swipe per user/target/event
swipeSchema.index(
  { eventId: 1, fromUser: 1, targetType: 1, targetId: 1 },
  { unique: true }
);
swipeSchema.index({ fromUser: 1, createdAt: -1 });
swipeSchema.index({ eventId: 1, targetType: 1, targetId: 1, action: 1 });

module.exports = mongoose.model('Swipe', swipeSchema);
