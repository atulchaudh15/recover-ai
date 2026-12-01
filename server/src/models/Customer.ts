import mongoose, { Schema, Document } from 'mongoose';
import type { RiskLevel } from '../types/index.js';

export interface ICustomer extends Document {
  customerId: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  lifetimeValue: number;
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  averageTransactionValue: number;
  lastSuccessfulPaymentAt?: Date;
  riskLevel: RiskLevel;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    customerId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, index: true },
    phone: { type: String, required: true },
    country: { type: String, default: 'IN' },
    lifetimeValue: { type: Number, default: 0 },
    totalTransactions: { type: Number, default: 0 },
    successfulTransactions: { type: Number, default: 0 },
    failedTransactions: { type: Number, default: 0 },
    averageTransactionValue: { type: Number, default: 0 },
    lastSuccessfulPaymentAt: { type: Date },
    riskLevel: { type: String, enum: ['low', 'medium', 'high'], default: 'low' },
  },
  { timestamps: true }
);

export const Customer = mongoose.model<ICustomer>('Customer', customerSchema);
