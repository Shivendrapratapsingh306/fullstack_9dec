const mongoose = require('mongoose');
const { ROLES } = require('./constants');

const participantSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    needs: { type: [{ type: String, enum: ROLES }], default: [] },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    organiserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '', maxlength: 1000 },
    mode: { type: String, enum: ['IN_PERSON', 'HYBRID', 'REMOTE'], default: 'HYBRID' },
    location: { type: String, default: 'Online / Campus' },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    teamMin: { type: Number, min: 1, max: 10, default: 2 },
    teamMax: { type: Number, min: 1, max: 10, default: 4 },
    themes: { type: [String], default: [] },
    teamDeadline: { type: Date, required: true },
    participants: { type: [participantSchema], default: [] },
  },
  { timestamps: true }
);

eventSchema.index({ 'participants.userId': 1 });

module.exports = mongoose.model('Event', eventSchema);
