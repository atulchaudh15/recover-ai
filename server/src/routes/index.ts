import { Router } from 'express';
import {
  dashboardSummary,
  analytics,
  auditLogs,
  agentChat,
  agentRun,
  healthCheck,
} from '../controllers/analyticsController.js';
import { authenticate, authorize, requireAdmin } from '../middleware/auth.js';
import { validateQuery, validateParams, validateBody } from '../middleware/validate.js';
import {
  paginationSchema,
  analyticsQuerySchema,
  agentChatSchema,
  runIdParamSchema,
} from '../validators/schemas.js';

const router = Router();

router.get('/health', healthCheck);

router.use(authenticate);

router.get('/dashboard/summary', dashboardSummary);
router.get('/analytics', validateQuery(analyticsQuerySchema), analytics);
router.get('/audit-logs', requireAdmin, validateQuery(paginationSchema), auditLogs);
router.post('/agent/chat', authorize('admin', 'analyst'), validateBody(agentChatSchema), agentChat);
router.get('/agent/runs/:id', validateParams(runIdParamSchema), agentRun);

export default router;
