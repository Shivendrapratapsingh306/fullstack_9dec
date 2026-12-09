const mongoose = require('mongoose');
const { ROLES } = require('./constants');

const joinRequestSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ROLES, required: true },
    message: { type: String, default: '', maxlength: 300 },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'DECLINED'],
      default: 'PENDING',
    },
  },
  { timestamps: true }
);

joinRequestSchema.index({ teamId: 1, userId: 1, status: 1 });

module.exports = mongoose.model('JoinRequest', joinRequestSchema);
