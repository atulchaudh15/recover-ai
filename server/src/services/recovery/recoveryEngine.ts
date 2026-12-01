import type { IPayment } from '../../models/Payment.js';
import type { ICustomer } from '../../models/Customer.js';
import type { RecoveryScoreResult, FailureReason, RecoveryAction } from '../../types/index.js';
import { classifyProbability, daysSince } from '../../utils/helpers.js';

const FAILURE_REASON_WEIGHTS: Record<FailureReason, number> = {
  temporary_bank_error: 18,
  network_error: 15,
  insufficient_funds: 8,
  authentication_failed: 5,
  limit_exceeded: 3,
  bank_declined: -5,
  card_expired: -12,
  unknown: -3,
};

const PAYMENT_METHOD_WEIGHTS: Record<string, number> = {
  upi: 8,
  netbanking: 5,
  wallet: 3,
  card: 0,
  emi: -2,
};

interface PaymentHistory {
  totalFailed: number;
  totalSuccessful: number;
  historicalRecoveryRate: number;
}

export function calculateRecoveryProbability(
  payment: IPayment,
  customer: ICustomer,
  history?: PaymentHistory
): RecoveryScoreResult {
  const positive: string[] = [];
  const negative: string[] = [];
  let score = 50;
  let confidence = 70;

  const successRate =
    customer.totalTransactions > 0
      ? (customer.successfulTransactions / customer.totalTransactions) * 100
      : 50;

  if (successRate >= 90) {
    score += 15;
    positive.push(`${successRate.toFixed(0)}% historical payment success rate`);
  } else if (successRate >= 75) {
    score += 8;
    positive.push(`${successRate.toFixed(0)}% historical payment success rate`);
  } else if (successRate < 50) {
    score -= 15;
    negative.push(`Low historical success rate (${successRate.toFixed(0)}%)`);
  } else {
    score -= 5;
    negative.push(`Moderate success rate (${successRate.toFixed(0)}%)`);
  }

  if (customer.failedTransactions === 0) {
    score += 10;
    positive.push('No previous failed payments on record');
  } else if (customer.failedTransactions <= 2) {
    score += 3;
    positive.push('Low failure frequency');
  } else if (customer.failedTransactions >= 5) {
    score -= 12;
    negative.push(`${customer.failedTransactions} previous failed payments`);
  } else {
    score -= 5;
    negative.push(`${customer.failedTransactions} previous failed payments`);
  }

  const failureReason = (payment.failureReason || 'unknown') as FailureReason;
  const reasonWeight = FAILURE_REASON_WEIGHTS[failureReason] ?? 0;
  score += reasonWeight;

  if (reasonWeight > 10) {
    positive.push(`Failure type: ${formatFailureReason(failureReason)} (often recoverable)`);
  } else if (reasonWeight < 0) {
    negative.push(`Failure type: ${formatFailureReason(failureReason)}`);
  }

  if (payment.attemptNumber === 1) {
    score += 8;
    positive.push('First retry attempt');
  } else if (payment.attemptNumber === 2) {
    score -= 3;
    negative.push('Second payment attempt');
  } else {
    score -= 10;
    negative.push(`Multiple attempts (${payment.attemptNumber})`);
  }

  const daysSinceSuccess = daysSince(customer.lastSuccessfulPaymentAt);
  if (daysSinceSuccess !== null && daysSinceSuccess <= 7) {
    score += 10;
    positive.push('Recent successful transaction');
  } else if (daysSinceSuccess !== null && daysSinceSuccess <= 30) {
    score += 4;
    positive.push('Successful payment within last 30 days');
  } else if (daysSinceSuccess !== null && daysSinceSuccess > 90) {
    score -= 8;
    negative.push('Long inactivity since last successful payment');
  }

  const avgAmount = customer.averageTransactionValue || payment.amount;
  const amountRatio = payment.amount / Math.max(avgAmount, 1);
  if (amountRatio > 1.5) {
    score -= 8;
    negative.push(`Transaction amount is ${amountRatio.toFixed(1)}x customer's average`);
  } else if (amountRatio <= 1.1) {
    score += 4;
    positive.push('Transaction amount aligns with customer average');
  }

  const methodWeight = PAYMENT_METHOD_WEIGHTS[payment.paymentMethod] ?? 0;
  score += methodWeight;
  if (methodWeight > 0) {
    positive.push(`${payment.paymentMethod.toUpperCase()} payment method`);
  }

  if (customer.lifetimeValue >= 50000) {
    score += 6;
    positive.push('High lifetime value customer');
    confidence += 5;
  } else if (customer.lifetimeValue < 5000) {
    score -= 3;
    negative.push('Low lifetime value customer');
  }

  if (history) {
    if (history.historicalRecoveryRate >= 60) {
      score += 8;
      positive.push(`${history.historicalRecoveryRate.toFixed(0)}% historical recovery rate`);
    } else if (history.historicalRecoveryRate < 30) {
      score -= 6;
      negative.push(`Low historical recovery rate (${history.historicalRecoveryRate.toFixed(0)}%)`);
    }
    confidence += 5;
  }

  if (customer.riskLevel === 'high') {
    score -= 10;
    negative.push('Customer flagged as high risk');
  } else if (customer.riskLevel === 'low') {
    score += 5;
    positive.push('Low risk customer profile');
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  confidence = Math.max(50, Math.min(95, Math.round(confidence)));

  return {
    score,
    confidence,
    factors: { positive, negative },
    classification: classifyProbability(score),
  };
}

function formatFailureReason(reason: FailureReason): string {
  return reason.replace(/_/g, ' ');
}

export function recommendRecoveryAction(
  score: number,
  failureReason: FailureReason | undefined,
  attemptNumber: number,
  amount: number
): { action: import('../../types/index.js').RecoveryAction; explanation: string; confidence: number } {
  if (score < 20) {
    return {
      action: 'no_action',
      explanation: 'Recovery probability is too low to justify automated action.',
      confidence: 85,
    };
  }

  if (failureReason === 'card_expired' && score >= 40) {
    return {
      action: 'generate_payment_link',
      explanation: 'Card expired — send updated payment link for customer to retry with new card.',
      confidence: 88,
    };
  }

  if (failureReason === 'insufficient_funds' && score >= 50) {
    return {
      action: 'send_reminder',
      explanation: 'Insufficient funds — gentle reminder with option to retry when funds are available.',
      confidence: 82,
    };
  }

  if (score >= 81 && attemptNumber === 1) {
    return {
      action: 'retry_payment',
      explanation: 'High recovery probability on first attempt — schedule automatic payment retry.',
      confidence: 91,
    };
  }

  if (score >= 61 && attemptNumber <= 2) {
    return {
      action: 'retry_payment',
      explanation: 'Good recovery probability — retry payment after brief delay.',
      confidence: 78,
    };
  }

  if (amount >= 20000 && score < 50) {
    return {
      action: 'escalate_to_human',
      explanation: 'High-value transaction with moderate recovery probability — escalate for manual review.',
      confidence: 80,
    };
  }

  if (score >= 40 && score < 61) {
    return {
      action: 'send_reminder',
      explanation: 'Moderate recovery probability — send personalized recovery reminder.',
      confidence: 72,
    };
  }

  if (score >= 61 && amount >= 10000) {
    return {
      action: 'offer_discount',
      explanation: 'High-value recoverable payment — offer small incentive to complete payment.',
      confidence: 75,
    };
  }

  if (score < 40) {
    return {
      action: 'escalate_to_human',
      explanation: 'Low recovery probability — escalate to recovery team for assessment.',
      confidence: 70,
    };
  }

  return {
    action: 'send_reminder',
    explanation: 'Send recovery reminder as default next best action.',
    confidence: 65,
  };
}
