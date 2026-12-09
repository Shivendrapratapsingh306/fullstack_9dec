const { z } = require('zod');
const { ROLES } = require('../models/constants');

const createTeamSchema = z.object({
  eventId: z.string().min(1, 'eventId is required'),
  name: z.string().trim().min(2, 'Team name must be at least 2 characters').max(80),
  description: z.string().trim().max(400).optional().default(''),
  captainRole: z.enum(ROLES).optional(),
  maxSize: z.coerce.number().int().min(2).max(10).optional(),
  openRoles: z.array(z.enum(ROLES)).max(8).optional().default([]),
});

const updateTeamSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(400).optional(),
  openRoles: z.array(z.enum(ROLES)).max(8).optional(),
});

const createInviteSchema = z.object({
  userId: z.string().min(1, 'userId is required'),
  role: z.enum(ROLES),
});

const respondSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE']),
});

const createJoinRequestSchema = z.object({
  role: z.enum(ROLES),
  message: z.string().trim().max(300).optional().default(''),
});

const transferCaptainSchema = z.object({
  newCaptainId: z.string().min(1, 'newCaptainId is required'),
});

module.exports = {
  createTeamSchema,
  updateTeamSchema,
  createInviteSchema,
  respondSchema,
  createJoinRequestSchema,
  transferCaptainSchema,
};
