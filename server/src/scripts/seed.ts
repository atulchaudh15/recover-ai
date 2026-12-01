import dotenv from 'dotenv';
dotenv.config();

import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { User, Customer, Payment, RecoveryCase, AgentRun, ActionLog } from '../models/index.js';
import { hashPassword } from '../services/auth/authService.js';
import { upsertRecoveryCase, ensureRecoveryCasesForFailedPayments } from '../services/recovery/recoveryService.js';
import { v4 as uuidv4 } from 'uuid';

const SEED = 42;

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = seededRandom(SEED);

const FIRST_NAMES = ['Aarav', 'Priya', 'Rahul', 'Ananya', 'Vikram', 'Sneha', 'Arjun', 'Kavya', 'Rohan', 'Meera'];
const LAST_NAMES = ['Sharma', 'Patel', 'Gupta', 'Reddy', 'Singh', 'Kumar', 'Iyer', 'Nair', 'Joshi', 'Mehta'];
const FAILURE_REASONS = [
  'insufficient_funds',
  'card_expired',
  'bank_declined',
  'network_error',
  'authentication_failed',
  'limit_exceeded',
  'temporary_bank_error',
  'unknown',
] as const;
const FAILURE_WEIGHTS = [25, 12, 18, 10, 8, 7, 15, 5];
const PAYMENT_METHODS = ['card', 'upi', 'netbanking', 'wallet', 'emi'];
const CARD_BRANDS = ['visa', 'mastercard', 'rupay', 'amex'];

function pickWeighted<T>(items: readonly T[], weights: number[]): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function randomDate(daysBack: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - Math.floor(rand() * daysBack));
  d.setHours(Math.floor(rand() * 24), Math.floor(rand() * 60), 0, 0);
  return d;
}

async function seed() {
  console.log('🌱 Starting RecoverAI seed...\n');
  await connectDatabase();

  await Promise.all([
    User.deleteMany({}),
    Customer.deleteMany({}),
    Payment.deleteMany({}),
    RecoveryCase.deleteMany({}),
    AgentRun.deleteMany({}),
    ActionLog.deleteMany({}),
  ]);

  const demoPassword = await hashPassword('RecoverAI@Demo2026');

  const users = await User.insertMany([
    {
      name: 'Admin User',
      email: 'admin@recoverai.demo',
      passwordHash: demoPassword,
      role: 'admin',
    },
    {
      name: 'Analyst User',
      email: 'analyst@recoverai.demo',
      passwordHash: demoPassword,
      role: 'analyst',
    },
  ]);
  console.log(`✓ Created ${users.length} users`);

  const customers = [];
  for (let i = 0; i < 120; i++) {
    const firstName = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)];
    const lastName = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)];
    const totalTx = Math.floor(rand() * 30) + 3;
    const failRate = rand();
    let failedTx: number;
    if (failRate < 0.6) failedTx = Math.floor(rand() * 2);
    else if (failRate < 0.85) failedTx = Math.floor(rand() * 4) + 2;
    else failedTx = Math.floor(rand() * 8) + 4;

    const successfulTx = Math.max(1, totalTx - failedTx);
    const avgAmount = Math.floor(rand() * 15000) + 500;
    const ltv = successfulTx * avgAmount * (0.8 + rand() * 0.4);

    let riskLevel: 'low' | 'medium' | 'high' = 'low';
    if (failedTx >= 5 || failRate > 0.85) riskLevel = 'high';
    else if (failedTx >= 2) riskLevel = 'medium';

    customers.push({
      customerId: `CUST-${String(i + 1).padStart(5, '0')}`,
      name: `${firstName} ${lastName}`,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${i}@demo.mail`,
      phone: `+91${9000000000 + i}`,
      country: 'IN',
      lifetimeValue: Math.round(ltv),
      totalTransactions: totalTx,
      successfulTransactions: successfulTx,
      failedTransactions: failedTx,
      averageTransactionValue: avgAmount,
      lastSuccessfulPaymentAt: randomDate(60),
      riskLevel,
    });
  }
  await Customer.insertMany(customers);
  console.log(`✓ Created ${customers.length} customers`);

  const payments = [];
  let txCounter = 0;
  let failedCount = 0;
  let recoveredCount = 0;

  for (const customer of customers) {
    const numPayments = customer.totalTransactions;
    for (let j = 0; j < numPayments; j++) {
      txCounter++;
      const isLastFew = j >= numPayments - customer.failedTransactions;
      let status: string;
      let failureReason: string | undefined;

      if (isLastFew && customer.failedTransactions > 0) {
        const failIndex = j - (numPayments - customer.failedTransactions);
        if (failIndex < customer.failedTransactions - 1 || rand() > 0.3) {
          status = 'failed';
          failedCount++;
          if (customer.failedTransactions <= 1 && customer.successfulTransactions >= 15) {
            failureReason = pickWeighted(FAILURE_REASONS, [5, 5, 5, 5, 5, 5, 60, 10]);
          } else if (customer.failedTransactions >= 5) {
            failureReason = pickWeighted(FAILURE_REASONS, [10, 30, 25, 5, 10, 10, 5, 5]);
          } else {
            failureReason = pickWeighted(FAILURE_REASONS, FAILURE_WEIGHTS);
          }
        } else {
          status = 'recovered';
          recoveredCount++;
        }
      } else {
        status = rand() > 0.05 ? 'success' : 'failed';
        if (status === 'failed') {
          failedCount++;
          failureReason = pickWeighted(FAILURE_REASONS, FAILURE_WEIGHTS);
        }
      }

      const amount = Math.round(customer.averageTransactionValue * (0.5 + rand() * 1.5));
      const method = PAYMENT_METHODS[Math.floor(rand() * PAYMENT_METHODS.length)];
      const createdAt = randomDate(90);
      const attemptNumber = status === 'failed' ? Math.floor(rand() * 3) + 1 : 1;

      payments.push({
        transactionId: `TXN-${String(txCounter).padStart(6, '0')}`,
        customerId: customer.customerId,
        amount,
        currency: 'INR',
        status,
        failureReason: status === 'failed' || status === 'recovery_in_progress' ? failureReason : undefined,
        paymentMethod: method,
        paymentMethodDetails: {
          type: method,
          last4: String(1000 + Math.floor(rand() * 9000)),
          brand: method === 'card' ? CARD_BRANDS[Math.floor(rand() * CARD_BRANDS.length)] : undefined,
          expiryMonth: method === 'card' ? Math.floor(rand() * 12) + 1 : undefined,
          expiryYear: method === 'card' ? 2024 + Math.floor(rand() * 4) : undefined,
        },
        attemptNumber,
        createdAt,
        failedAt: status === 'failed' ? createdAt : undefined,
        recoveredAt: status === 'recovered' ? new Date(createdAt.getTime() + 86400000 * 2) : undefined,
        metadata: { source: 'seed', demo: true },
      });
    }
  }

  // Ensure we have 500+ payments
  while (payments.length < 520) {
    txCounter++;
    const customer = customers[Math.floor(rand() * customers.length)];
    const status = rand() > 0.25 ? 'success' : 'failed';
    const amount = Math.round(customer.averageTransactionValue * (0.5 + rand() * 2));
    if (status === 'failed') failedCount++;
    payments.push({
      transactionId: `TXN-${String(txCounter).padStart(6, '0')}`,
      customerId: customer.customerId,
      amount,
      currency: 'INR',
      status,
      failureReason: status === 'failed' ? pickWeighted(FAILURE_REASONS, FAILURE_WEIGHTS) : undefined,
      paymentMethod: PAYMENT_METHODS[Math.floor(rand() * PAYMENT_METHODS.length)],
      paymentMethodDetails: { type: 'card', last4: String(1000 + Math.floor(rand() * 9000)) },
      attemptNumber: 1,
      createdAt: randomDate(30),
      failedAt: status === 'failed' ? randomDate(7) : undefined,
      metadata: { source: 'seed_extra' },
    });
  }

  await Payment.insertMany(payments);
  console.log(`✓ Created ${payments.length} payments (${failedCount} failed, ${recoveredCount} recovered)`);

  const created = await ensureRecoveryCasesForFailedPayments(300);
  console.log(`✓ Created ${created} recovery cases`);

  // Seed a few action logs
  await ActionLog.insertMany([
    {
      actionId: `ACT-${uuidv4().slice(0, 8).toUpperCase()}`,
      actionType: 'demo_scenario',
      performedBy: users[0]._id,
      performedByName: users[0].name,
      target: 'system',
      status: 'success',
      result: 'Initial seed completed',
    },
  ]);

  console.log('\n✅ Seed completed successfully!');
  console.log('\nDemo credentials:');
  console.log('  Admin:   admin@recoverai.demo / RecoverAI@Demo2026');
  console.log('  Analyst: analyst@recoverai.demo / RecoverAI@Demo2026');

  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
