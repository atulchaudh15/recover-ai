import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { calculateRecoveryProbability, recommendRecoveryAction } from '../src/services/recovery/recoveryEngine.js';
import type { IPayment } from '../src/models/Payment.js';
import type { ICustomer } from '../src/models/Customer.js';

describe('Recovery Probability Engine', () => {
  it('should give high score for loyal customer with temporary bank error', () => {
    const payment = {
      failureReason: 'temporary_bank_error',
      attemptNumber: 1,
      amount: 5000,
      paymentMethod: 'upi',
    } as IPayment;

    const customer = {
      totalTransactions: 21,
      successfulTransactions: 20,
      failedTransactions: 1,
      averageTransactionValue: 4500,
      lifetimeValue: 90000,
      lastSuccessfulPaymentAt: new Date(Date.now() - 2 * 86400000),
      riskLevel: 'low',
    } as ICustomer;

    const result = calculateRecoveryProbability(payment, customer);
    expect(result.score).toBeGreaterThanOrEqual(61);
    expect(result.classification).toMatch(/High|Very High/);
    expect(result.factors.positive.length).toBeGreaterThan(0);
  });

  it('should give low score for high-risk customer with expired card', () => {
    const payment = {
      failureReason: 'card_expired',
      attemptNumber: 3,
      amount: 25000,
      paymentMethod: 'card',
    } as IPayment;

    const customer = {
      totalTransactions: 10,
      successfulTransactions: 4,
      failedTransactions: 6,
      averageTransactionValue: 8000,
      lifetimeValue: 32000,
      lastSuccessfulPaymentAt: new Date(Date.now() - 120 * 86400000),
      riskLevel: 'high',
    } as ICustomer;

    const result = calculateRecoveryProbability(payment, customer);
    expect(result.score).toBeLessThan(50);
    expect(result.factors.negative.length).toBeGreaterThan(0);
  });

  it('should recommend retry for high probability first attempt', () => {
    const rec = recommendRecoveryAction(85, 'temporary_bank_error', 1, 5000);
    expect(rec.action).toBe('retry_payment');
    expect(rec.confidence).toBeGreaterThan(70);
  });

  it('should recommend payment link for expired card', () => {
    const rec = recommendRecoveryAction(55, 'card_expired', 1, 3000);
    expect(rec.action).toBe('generate_payment_link');
  });
});

describe('Authentication', () => {
  let mongo: MongoMemoryServer;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  it('should hash and verify passwords', async () => {
    const { hashPassword, verifyPassword } = await import('../src/services/auth/authService.js');
    const hash = await hashPassword('testpassword123');
    expect(await verifyPassword(hash, 'testpassword123')).toBe(true);
    expect(await verifyPassword(hash, 'wrongpassword')).toBe(false);
  });
});

describe('Analytics calculations', () => {
  it('should classify probability buckets correctly', async () => {
    const { classifyProbability } = await import('../src/utils/helpers.js');
    expect(classifyProbability(25)).toBe('Low');
    expect(classifyProbability(45)).toBe('Medium');
    expect(classifyProbability(75)).toBe('High');
    expect(classifyProbability(90)).toBe('Very High');
  });
});
