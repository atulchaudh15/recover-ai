import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const paginationSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const paymentFilterSchema = paginationSchema.extend({
  status: z.string().optional(),
  failureReason: z.string().optional(),
  priority: z.string().optional(),
  minAmount: z.coerce.number().optional(),
  maxAmount: z.coerce.number().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const recoveryFilterSchema = paginationSchema.extend({
  priority: z.string().optional(),
  minProbability: z.coerce.number().optional(),
  maxProbability: z.coerce.number().optional(),
  action: z.string().optional(),
  status: z.string().optional(),
});

export const idParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID'),
});

export const runIdParamSchema = z.object({
  id: z.string().min(1),
});

export const agentChatSchema = z.object({
  message: z.string().min(1).max(4000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    )
    .optional()
    .default([]),
  confirmActions: z.boolean().optional(),
});

export const executeActionSchema = z.object({
  actionType: z.enum([
    'retry_payment',
    'send_reminder',
    'generate_payment_link',
    'offer_discount',
    'escalate_to_human',
    'no_action',
  ]),
  confirmed: z.boolean().default(false),
});

export const analyticsQuerySchema = z.object({
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().min(1).optional(),
  notificationPreferences: z
    .object({
      emailAlerts: z.boolean().optional(),
      recoveryUpdates: z.boolean().optional(),
      weeklyDigest: z.boolean().optional(),
    })
    .optional(),
});

export const generateMessageSchema = z.object({
  tone: z.enum(['professional', 'friendly', 'urgent']).default('professional'),
});
