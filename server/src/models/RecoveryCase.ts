import mongoose, { Schema, Document } from 'mongoose';
import type {
  RecoveryPriority,
  RecoveryAction,
  RecoveryCaseStatus,
} from '../types/index.js';

export interface IRecoveryCase extends Document {
  caseId: string;
  paymentId: mongoose.Types.ObjectId;
  customerId: string;
  transactionId: string;
  recoveryProbability: number;
  priority: RecoveryPriority;
  recommendedAction: RecoveryAction;
  confidence: number;
  reasoning: string;
  status: RecoveryCaseStatus;
  estimatedRecoverableAmount: number;
  probabilityFactors: {
    positive: string[];
    negative: string[];
  };
  recoveryMessage?: string;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt?: Date;
}

const recoveryCaseSchema = new Schema<IRecoveryCase>(
  {
    caseId: { type: String, required: true, unique: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    customerId: { type: String, required: true, index: true },
    transactionId: { type: String, required: true, index: true },
    recoveryProbability: { type: Number, required: true },
    priority: { type: String, enum: ['critical', 'high', 'medium', 'low'], index: true },
    recommendedAction: {
      type: String,
      enum: [
        'retry_payment',
        'send_reminder',
        'generate_payment_link',
        'offer_discount',
        'escalate_to_human',
        'no_action',
      ],
    },
    confidence: { type: Number, required: true },
    reasoning: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'executed', 'recovered', 'failed', 'escalated'],
      default: 'pending',
      index: true,
    },
    estimatedRecoverableAmount: { type: Number, required: true },
    probabilityFactors: {
      positive: [{ type: String }],
      negative: [{ type: String }],
    },
    recoveryMessage: { type: String },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

export const RecoveryCase = mongoose.model<IRecoveryCase>('RecoveryCase', recoveryCaseSchema);
