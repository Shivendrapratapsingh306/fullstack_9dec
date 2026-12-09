const { z } = require('zod');
const { ROLES, AVAILABILITY_SLOTS } = require('../models/constants');

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || /^https?:\/\/.+/i.test(v),
    'Must be a valid http(s) URL'
  )
  .optional()
  .default('');

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  headline: z.string().trim().max(140).optional(),
  whatToBuild: z.string().trim().max(500).optional(),
  photoUrl: z.string().trim().max(500).optional(),
  skills: z
    .array(
      z.object({
        skillId: z.string().min(1),
        name: z.string().trim().min(1).optional(),
        level: z.number().int().min(1).max(5),
      })
    )
    .max(20)
    .optional(),
  roles: z.array(z.enum(ROLES)).max(5).optional(),
  interests: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  availability: z.array(z.enum(AVAILABILITY_SLOTS)).max(4).optional(),
  modePreference: z.enum(['ANY', 'IN_PERSON', 'REMOTE']).optional(),
  experienceLevel: z.number().int().min(1).max(4).optional(),
  college: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  links: z
    .object({
      github: optionalUrl,
      linkedin: optionalUrl,
      portfolio: optionalUrl,
    })
    .optional(),
});

module.exports = { updateProfileSchema };
