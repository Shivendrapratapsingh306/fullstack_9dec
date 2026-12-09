const mongoose = require('mongoose');
const { ROLES, TEAM_STATUSES } = require('./constants');

const memberSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ROLES, required: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', maxlength: 400 },
    captainId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: { type: [memberSchema], default: [] },
    maxSize: { type: Number, min: 2, max: 10, required: true },
    openRoles: { type: [{ type: String, enum: ROLES }], default: [] },
    status: { type: String, enum: TEAM_STATUSES, default: 'OPEN', index: true },
  },
  { timestamps: true }
);

teamSchema.index({ eventId: 1, 'members.userId': 1 });

module.exports = mongoose.model('Team', teamSchema);
