import { Payment } from '../../models/Payment.js';
import { RecoveryCase } from '../../models/RecoveryCase.js';
import {
  calculateRecoveryProbability,
  recommendRecoveryAction,
} from './recoveryEngine.js';
import { Customer } from '../../models/Customer.js';
import { NotFoundError } from '../../utils/AppError.js';
import { mapScoreToPriority } from '../../utils/helpers.js';
import { v4 as uuidv4 } from 'uuid';
import type { IRecoveryCase } from '../../models/RecoveryCase.js';

export async function getHistoricalRecoveryRate(customerId: string): Promise<number> {
  const failed = await Payment.countDocuments({ customerId, status: 'failed' });
  const recovered = await Payment.countDocuments({ customerId, status: 'recovered' });
  const total = failed + recovered;
  if (total === 0) return 50;
  return (recovered / total) * 100;
}

export async function analyzePayment(transactionId: string) {
  const payment = await Payment.findOne({ transactionId }).lean();
  if (!payment) throw new NotFoundError('Payment');

  const customer = await Customer.findOne({ customerId: payment.customerId }).lean();
  if (!customer) throw new NotFoundError('Customer');

  const historicalRecoveryRate = await getHistoricalRecoveryRate(payment.customerId);
  const scoreResult = calculateRecoveryProbability(
  payment as unknown as Parameters<typeof calculateRecoveryProbability>[0],
  customer as unknown as Parameters<typeof calculateRecoveryProbability>[1],
    {
      totalFailed: customer.failedTransactions,
      totalSuccessful: customer.successfulTransactions,
      historicalRecoveryRate,
    }
  );

  const recommendation = recommendRecoveryAction(
    scoreResult.score,
    payment.failureReason,
    payment.attemptNumber,
    payment.amount
  );

  return {
    payment,
    customer,
    recoveryScore: scoreResult,
    recommendation: {
      action: recommendation.action,
      priority: mapScoreToPriority(scoreResult.score, payment.amount),
      confidence: recommendation.confidence,
      explanation: recommendation.explanation,
    },
  };
}

export async function upsertRecoveryCase(transactionId: string): Promise<IRecoveryCase> {
  const analysis = await analyzePayment(transactionId);
  const { payment, recoveryScore, recommendation } = analysis;

  const existing = await RecoveryCase.findOne({ transactionId });
  const reasoning = buildReasoning(recoveryScore, recommendation.explanation);

  if (existing) {
    existing.recoveryProbability = recoveryScore.score;
    existing.priority = recommendation.priority;
    existing.recommendedAction = recommendation.action;
    existing.confidence = recommendation.confidence;
    existing.reasoning = reasoning;
    existing.estimatedRecoverableAmount = Math.round(
      payment.amount * (recoveryScore.score / 100)
    );
    existing.probabilityFactors = recoveryScore.factors;
    await existing.save();
    return existing;
  }

  const recoveryCase = await RecoveryCase.create({
    caseId: `RC-${uuidv4().slice(0, 8).toUpperCase()}`,
    paymentId: payment._id,
    customerId: payment.customerId,
    transactionId: payment.transactionId,
    recoveryProbability: recoveryScore.score,
    priority: recommendation.priority,
    recommendedAction: recommendation.action,
    confidence: recommendation.confidence,
    reasoning,
    status: 'pending',
    estimatedRecoverableAmount: Math.round(payment.amount * (recoveryScore.score / 100)),
    probabilityFactors: recoveryScore.factors,
  });

  return recoveryCase;
}

function buildReasoning(
  score: { score: number; factors: { positive: string[]; negative: string[] } },
  explanation: string
): string {
  const positives = score.factors.positive.slice(0, 3).join('; ');
  return `${explanation} Key factors: ${positives || 'Standard recovery assessment'}.`;
}

export async function ensureRecoveryCasesForFailedPayments(limit = 200): Promise<number> {
  const failedPayments = await Payment.find({ status: 'failed' })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  let created = 0;
  for (const payment of failedPayments) {
    const exists = await RecoveryCase.findOne({ transactionId: payment.transactionId });
    if (!exists) {
      await upsertRecoveryCase(payment.transactionId);
      created++;
    }
  }
  return created;
}
