import mongoose, { Schema, Document } from 'mongoose';
import type { UserRole } from '../types/index.js';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  notificationPreferences: {
    emailAlerts: boolean;
    recoveryUpdates: boolean;
    weeklyDigest: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'analyst'], default: 'analyst' },
    notificationPreferences: {
      emailAlerts: { type: Boolean, default: true },
      recoveryUpdates: { type: Boolean, default: true },
      weeklyDigest: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', userSchema);
