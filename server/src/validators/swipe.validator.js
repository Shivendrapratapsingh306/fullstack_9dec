const { z } = require('zod');
const { SWIPE_ACTIONS } = require('../models/constants');

const swipeSchema = z.object({
  targetType: z.enum(['USER', 'TEAM']).default('USER'),
  targetId: z.string().min(1, 'targetId is required'),
  action: z.enum(SWIPE_ACTIONS),
});

const sendMessageSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(2000),
  clientId: z.string().trim().max(100).optional(),
});

module.exports = {
  swipeSchema,
  sendMessageSchema,
};
