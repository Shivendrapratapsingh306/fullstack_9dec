const { z } = require('zod');

const createReportSchema = z.object({
  against: z.string().min(1, 'Reported user ID is required'),
  eventId: z.string().optional(),
  reason: z.enum(['SPAM', 'HARASSMENT', 'FAKE_PROFILE', 'INAPPROPRIATE_CONTENT', 'OTHER']),
  details: z.string().trim().max(500).optional().default(''),
});

const blockUserSchema = z.object({
  userId: z.string().min(1, 'User ID to block is required'),
});

const resolveReportSchema = z.object({
  status: z.enum(['RESOLVED', 'DISMISSED']),
  resolutionNote: z.string().trim().max(400).optional().default(''),
  banUser: z.boolean().optional().default(false),
});

const updateUserAdminSchema = z.object({
  isBanned: z.boolean().optional(),
  banReason: z.string().trim().max(300).optional(),
  organiserApproved: z.boolean().optional(),
});

const createSkillSchema = z.object({
  name: z.string().trim().min(1).max(60),
  category: z.string().trim().min(1).max(40),
  aliases: z.array(z.string().trim().min(1).max(40)).optional().default([]),
});

const updateSkillSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  category: z.string().trim().min(1).max(40).optional(),
  aliases: z.array(z.string().trim().min(1).max(40)).optional(),
  isActive: z.boolean().optional(),
});

module.exports = {
  createReportSchema,
  blockUserSchema,
  resolveReportSchema,
  updateUserAdminSchema,
  createSkillSchema,
  updateSkillSchema,
};
