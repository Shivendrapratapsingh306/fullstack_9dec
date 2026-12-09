const { z } = require('zod');
const { ROLES } = require('../models/constants');

const createEventSchema = z
  .object({
    name: z.string().trim().min(3, 'Hackathon name is required').max(120),
    description: z.string().trim().max(1000).optional().default(''),
    mode: z.enum(['IN_PERSON', 'HYBRID', 'REMOTE']).default('HYBRID'),
    location: z.string().trim().max(120).optional().default('Online / Campus'),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    teamDeadline: z.coerce.date(),
    teamMin: z.coerce.number().int().min(1).max(10).default(2),
    teamMax: z.coerce.number().int().min(2).max(10).default(4),
    themes: z.array(z.string().trim().min(1).max(40)).min(1).max(10),
  })
  .refine((d) => d.teamMax >= d.teamMin, {
    message: 'Max team size must be >= min team size',
    path: ['teamMax'],
  })
  .refine((d) => d.endAt >= d.startAt, {
    message: 'End date must be after start date',
    path: ['endAt'],
  });

const joinEventSchema = z.object({
  needs: z.array(z.enum(ROLES)).max(8).optional().default([]),
});

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(120),
  message: z.string().trim().min(5, 'Announcement message is required').max(1000),
  audience: z.enum(['ALL', 'SOLO_BUILDERS']).default('ALL'),
});

module.exports = {
  createEventSchema,
  joinEventSchema,
  createAnnouncementSchema,
};
