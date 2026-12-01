import mongoose, { Schema, Document } from 'mongoose';
import type { RecoveryAction } from '../types/index.js';

export interface IActionLog extends Document {
  actionId: string;
  recoveryCaseId?: mongoose.Types.ObjectId;
  actionType: RecoveryAction | 'ai_analysis' | 'demo_scenario' | 'login' | 'agent_chat';
  performedBy: string; // userId string from JWT
  performedByName: string;
  target: string;
  status: 'success' | 'failed' | 'pending';
  result: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const actionLogSchema = new Schema<IActionLog>(
  {
    actionId: { type: String, required: true, unique: true, index: true },
    recoveryCaseId: { type: Schema.Types.ObjectId, ref: 'RecoveryCase' },
    actionType: { type: String, required: true, index: true },
    performedBy: { type: String, required: true, index: true }, // store as string userId
    performedByName: { type: String, required: true },
    target: { type: String, required: true },
    status: { type: String, enum: ['success', 'failed', 'pending'], default: 'success' },
    result: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

actionLogSchema.index({ createdAt: -1 });

export const ActionLog = mongoose.model<IActionLog>('ActionLog', actionLogSchema);

