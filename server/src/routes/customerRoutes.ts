import { Router } from 'express';
import { getCustomers, getCustomerById } from '../controllers/customerController.js';
import { authenticate } from '../middleware/auth.js';
import { validateQuery, validateParams } from '../middleware/validate.js';
import { paginationSchema, idParamSchema } from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.get('/', validateQuery(paginationSchema), getCustomers);
router.get('/:id', validateParams(idParamSchema), getCustomerById);

export default router;
