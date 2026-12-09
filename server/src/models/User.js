const mongoose = require('mongoose');
const { ROLES, AVAILABILITY_SLOTS, USER_ROLES } = require('./constants');

const userSkillSchema = new mongoose.Schema(
  {
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill', required: true },
    name: { type: String, required: true, trim: true },
    level: { type: Number, min: 1, max: 5, required: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, default: 'BUILDER', index: true },
    organiserApproved: { type: Boolean, default: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    photoUrl: { type: String, default: '' },
    headline: { type: String, default: '', trim: true, maxlength: 140 },
    whatToBuild: { type: String, default: '', trim: true, maxlength: 500 },
    skills: { type: [userSkillSchema], default: [] },
    roles: { type: [{ type: String, enum: ROLES }], default: [] },
    interests: { type: [String], default: [] },
    availability: { type: [{ type: String, enum: AVAILABILITY_SLOTS }], default: [] },
    modePreference: {
      type: String,
      enum: ['ANY', 'IN_PERSON', 'REMOTE'],
      default: 'ANY',
    },
    experienceLevel: { type: Number, min: 1, max: 4, default: 2 },
    college: { type: String, default: '', trim: true, maxlength: 120 },
    city: { type: String, default: '', trim: true, maxlength: 80 },
    links: {
      github: { type: String, default: '', trim: true },
      linkedin: { type: String, default: '', trim: true },
      portfolio: { type: String, default: '', trim: true },
    },
    completeness: { type: Number, min: 0, max: 100, default: 0 },
    isBanned: { type: Boolean, default: false, index: true },
    banReason: { type: String, default: '' },
    roleAffinity: { type: Map, of: Number, default: {} },
    lastActiveAt: { type: Date, default: Date.now },
    lastUndoAt: { type: Date, default: null },
    emailVerified: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.index({ roles: 1, isBanned: 1 });
userSchema.index({ college: 1, city: 1 });

module.exports = mongoose.model('User', userSchema);
