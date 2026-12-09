const mongoose = require('mongoose');

const deckImpressionSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    viewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    count: { type: Number, default: 1 },
    lastShownAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

deckImpressionSchema.index({ eventId: 1, viewerId: 1, targetId: 1 }, { unique: true });

module.exports = mongoose.model('DeckImpression', deckImpressionSchema);
