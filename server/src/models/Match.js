const mongoose = require('mongoose');

const matchSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    users: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      required: true,
      validate: [(v) => v.length === 2, 'Match must have exactly 2 users'],
    },
    pairKey: { type: String, required: true, unique: true },
    isSuper: { type: Boolean, default: false },
    superBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    lastMessageAt: { type: Date, default: null },
    lastMessagePreview: { type: String, default: '' },
    closed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

matchSchema.index({ users: 1, lastMessageAt: -1 });

module.exports = mongoose.model('Match', matchSchema);
