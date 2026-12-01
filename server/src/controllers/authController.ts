import { Response, NextFunction } from 'express';
import { loginUser, getUserById } from '../services/auth/authService.js';
import { User } from '../models/User.js';
import type { AuthRequest } from '../middleware/auth.js';

export async function login(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const result = await loginUser(req.body.email, req.body.password);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function me(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const user = await getUserById(req.user!.userId);
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    // SECURITY: Only allow explicitly whitelisted fields.
    // Never allow role, passwordHash, email, _id, or any auth/authorization field.
    const allowedUpdate: Record<string, unknown> = {};
    if (req.body.name !== undefined) allowedUpdate.name = req.body.name;
    if (req.body.notificationPreferences !== undefined) {
      allowedUpdate.notificationPreferences = {
        emailAlerts: req.body.notificationPreferences.emailAlerts,
        recoveryUpdates: req.body.notificationPreferences.recoveryUpdates,
        weeklyDigest: req.body.notificationPreferences.weeklyDigest,
      };
    }

    const user = await User.findByIdAndUpdate(
      req.user!.userId,
      { $set: allowedUpdate },
      { new: true, runValidators: true }
    ).select('-passwordHash');
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

export async function getSettings(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { env, isAiConfigured } = await import('../config/env.js');
    res.json({
      success: true,
      data: {
        demoMode: env.DEMO_MODE,
        aiConfigured: isAiConfigured(),
        aiModel: env.AI_MODEL,
      },
    });
  } catch (err) {
    next(err);
  }
}
