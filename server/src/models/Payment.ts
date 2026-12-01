import mongoose, { Schema, Document } from 'mongoose';
import type { PaymentStatus, FailureReason } from '../types/index.js';

export interface IPayment extends Document {
  transactionId: string;
  customerId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  failureReason?: FailureReason;
  paymentMethod: string;
  paymentMethodDetails: {
    type: string;
    last4: string;
    brand?: string;
    expiryMonth?: number;
    expiryYear?: number;
  };
  attemptNumber: number;
  createdAt: Date;
  failedAt?: Date;
  recoveredAt?: Date;
  metadata: Record<string, unknown>;
}

const paymentSchema = new Schema<IPayment>(
  {
    transactionId: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, required: true, index: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['success', 'failed', 'pending', 'recovery_in_progress', 'recovered', 'abandoned'],
      index: true,
    },
    failureReason: {
      type: String,
      enum: [
        'insufficient_funds',
        'card_expired',
        'bank_declined',
        'network_error',
        'authentication_failed',
        'limit_exceeded',
        'temporary_bank_error',
        'unknown',
      ],
      index: true,
    },
    paymentMethod: { type: String, required: true },
    paymentMethodDetails: {
      type: { type: String },
      last4: { type: String },
      brand: { type: String },
      expiryMonth: { type: Number },
      expiryYear: { type: Number },
    },
    attemptNumber: { type: Number, default: 1 },
    failedAt: { type: Date },
    recoveredAt: { type: Date },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

paymentSchema.index({ createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
