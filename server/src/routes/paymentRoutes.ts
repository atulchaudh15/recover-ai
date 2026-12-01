import { Router } from 'express';
import {
  getPayments,
  getPaymentById,
  analyzePaymentById,
  generateMessage,
  executePaymentAction,
} from '../controllers/paymentController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateQuery, validateParams, validateBody } from '../middleware/validate.js';
import {
  paymentFilterSchema,
  idParamSchema,
  executeActionSchema,
  generateMessageSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.get('/', validateQuery(paymentFilterSchema), getPayments);
router.get('/:id', validateParams(idParamSchema), getPaymentById);
router.post('/:id/analyze', validateParams(idParamSchema), analyzePaymentById);
router.post('/:id/message', validateParams(idParamSchema), validateBody(generateMessageSchema), generateMessage);
router.post(
  '/:id/execute',
  authorize('admin', 'analyst'),
  validateParams(idParamSchema),
  validateBody(executeActionSchema),
  executePaymentAction
);

export default router;
