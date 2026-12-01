import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { User } from '../../models/User.js';
import { env } from '../../config/env.js';
import { UnauthorizedError } from '../../utils/AppError.js';
import type { JwtPayload } from '../../types/index.js';
import { v4 as uuidv4 } from 'uuid';
import { ActionLog } from '../../models/ActionLog.js';

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] });
}

export function verifyToken(token: string): JwtPayload {
  try {
    return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }
}

export async function loginUser(email: string, password: string) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) throw new UnauthorizedError('Invalid credentials');

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) throw new UnauthorizedError('Invalid credentials');

  const token = signToken({
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
  });

  await ActionLog.create({
    actionId: `ACT-${uuidv4().slice(0, 8).toUpperCase()}`,
    actionType: 'login',
    performedBy: user._id,
    performedByName: user.name,
    target: user.email,
    status: 'success',
    result: 'User logged in successfully',
  });

  return {
    token,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      notificationPreferences: user.notificationPreferences,
    },
  };
}

export async function getUserById(userId: string) {
  const user = await User.findById(userId).select('-passwordHash').lean();
  if (!user) throw new UnauthorizedError('User not found');
  return user;
}
