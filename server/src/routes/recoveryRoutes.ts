import { Router } from 'express';
import {
  getRecoveryCases,
  getRecoveryCaseById,
  analyzeRecoveryCase,
  executeRecoveryCaseAction,
  approveRecoveryCase,
  runDemo,
} from '../controllers/recoveryController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateQuery, validateParams, validateBody } from '../middleware/validate.js';
import { recoveryFilterSchema, idParamSchema, executeActionSchema } from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.get('/', validateQuery(recoveryFilterSchema), getRecoveryCases);
router.post('/demo-scenario', authorize('admin', 'analyst'), runDemo);
router.get('/:id', validateParams(idParamSchema), getRecoveryCaseById);
router.post('/:id/analyze', validateParams(idParamSchema), analyzeRecoveryCase);
router.post('/:id/approve', validateParams(idParamSchema), approveRecoveryCase);
router.post(
  '/:id/execute',
  authorize('admin', 'analyst'),
  validateParams(idParamSchema),
  validateBody(executeActionSchema),
  executeRecoveryCaseAction
);

export default router;
