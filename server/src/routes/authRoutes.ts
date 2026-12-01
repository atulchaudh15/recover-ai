import { Router } from 'express';
import { login, me, updateProfile, getSettings } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, updateProfileSchema } from '../validators/schemas.js';

const router = Router();

router.post('/login', validateBody(loginSchema), login);
router.get('/me', authenticate, me);
router.patch('/profile', authenticate, validateBody(updateProfileSchema), updateProfile);
router.get('/settings', authenticate, getSettings);

export default router;
