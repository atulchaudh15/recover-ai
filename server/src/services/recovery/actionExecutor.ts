import { Payment } from '../../models/Payment.js';
import { RecoveryCase } from '../../models/RecoveryCase.js';
import { Customer } from '../../models/Customer.js';
import { ActionLog } from '../../models/ActionLog.js';
import type { RecoveryAction } from '../../types/index.js';
import { NotFoundError, ForbiddenError } from '../../utils/AppError.js';
import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';

const ACTION_RESULTS: Record<RecoveryAction, string> = {
  retry_payment: 'Payment retry scheduled successfully (simulated).',
  send_reminder: 'Recovery reminder queued for delivery (simulated).',
  generate_payment_link: 'Demo payment link generated: https://pay.recoverai.demo/link/demo',
  offer_discount: 'Recovery offer created with 5% discount (simulated).',
  escalate_to_human: 'Case escalated to risk/recovery team.',
  no_action: 'No action taken — case marked for monitoring.',
};

export async function executeRecoveryAction(
  recoveryCaseId: string,
  actionType: RecoveryAction,
  userId: string,
  userName: string,
  confirmed = false
) {
  if (!mongoose.Types.ObjectId.isValid(recoveryCaseId)) {
    throw new NotFoundError('Recovery case');
  }

  const recoveryCase = await RecoveryCase.findById(recoveryCaseId);
  if (!recoveryCase) throw new NotFoundError('Recovery case');

  const sensitiveActions: RecoveryAction[] = [
    'retry_payment',
    'offer_discount',
    'escalate_to_human',
  ];

  if (sensitiveActions.includes(actionType) && !confirmed) {
    return {
      requiresConfirmation: true,
      message: `Executing "${actionType}" requires confirmation. This is a simulated demo action.`,
      recoveryCase,
    };
  }

  const payment = await Payment.findById(recoveryCase.paymentId);
  if (!payment) throw new NotFoundError('Payment');

  const resultMessage = ACTION_RESULTS[actionType];
  let paymentStatus = payment.status;
  let caseStatus = recoveryCase.status;

  if (actionType === 'retry_payment') {
    payment.status = 'recovery_in_progress';
    caseStatus = 'executed';
  } else if (actionType === 'escalate_to_human') {
    caseStatus = 'escalated';
  } else if (actionType === 'no_action') {
    caseStatus = 'failed';
  } else {
    caseStatus = 'executed';
  }

  // Simulate recovery success based on probability
  const recoverySuccess = Math.random() * 100 < recoveryCase.recoveryProbability;
  if (actionType === 'retry_payment' && recoverySuccess) {
    payment.status = 'recovered';
    payment.recoveredAt = new Date();
    caseStatus = 'recovered';
    recoveryCase.resolvedAt = new Date();

    const customer = await Customer.findOne({ customerId: payment.customerId });
    if (customer) {
      customer.successfulTransactions += 1;
      customer.lifetimeValue += payment.amount;
      customer.lastSuccessfulPaymentAt = new Date();
      await customer.save();
    }
  }

  payment.metadata = {
    ...payment.metadata,
    lastRecoveryAction: actionType,
    lastRecoveryAt: new Date().toISOString(),
  };
  await payment.save();

  recoveryCase.status = caseStatus;
  recoveryCase.recommendedAction = actionType;
  await recoveryCase.save();

  await ActionLog.create({
    actionId: `ACT-${uuidv4().slice(0, 8).toUpperCase()}`,
    recoveryCaseId: recoveryCase._id,
    actionType,
    performedBy: userId,
    performedByName: userName,
    target: recoveryCase.transactionId,
    status: 'success',
    result: resultMessage,
    metadata: { simulated: true, caseStatus },
  });

  return {
    requiresConfirmation: false,
    message: resultMessage,
    recoveryCase,
    payment,
    recovered: caseStatus === 'recovered',
  };
}

export async function runDemoScenario(userId: string, userName: string) {
  const steps: Array<{ step: number; title: string; status: string; detail: string }> = [];

  steps.push({
    step: 1,
    title: 'Detect Failed Payments',
    status: 'completed',
    detail: 'Scanning database for failed transactions...',
  });

  const failedCount = await Payment.countDocuments({ status: 'failed' });
  const failedPayments = await Payment.find({ status: 'failed' })
    .sort({ amount: -1 })
    .limit(10)
    .lean();

  steps.push({
    step: 2,
    title: 'Analyze Customers',
    status: 'completed',
    detail: `Analyzing ${failedPayments.length} high-value failed payments across ${failedCount} total failures.`,
  });

  const opportunities: Array<{
    transactionId: string;
    amount: number;
    score: number;
    action: RecoveryAction;
    customerName: string;
  }> = [];

  for (const payment of failedPayments.slice(0, 5)) {
    const { analyzePayment } = await import('./recoveryService.js');
    const analysis = await analyzePayment(payment.transactionId);
    opportunities.push({
      transactionId: payment.transactionId,
      amount: payment.amount,
      score: analysis.recoveryScore.score,
      action: analysis.recommendation.action,
      customerName: analysis.customer.name,
    });
  }

  steps.push({
    step: 3,
    title: 'Calculate Recovery Scores',
    status: 'completed',
    detail: `Scored ${opportunities.length} payments using deterministic recovery engine.`,
  });

  const highConfidence = opportunities.filter((o) => o.score >= 80);
  steps.push({
    step: 4,
    title: 'Identify Top Opportunities',
    status: 'completed',
    detail: `Found ${highConfidence.length} high-confidence recovery opportunities (≥80% probability).`,
  });

  steps.push({
    step: 5,
    title: 'Generate Recovery Messages',
    status: 'completed',
    detail: 'Personalized recovery messages prepared for top opportunities.',
  });

  steps.push({
    step: 6,
    title: 'Recommend Actions',
    status: 'completed',
    detail: highConfidence.map((o) => `${o.transactionId}: ${o.action}`).join('; ') || 'Retry and reminder actions recommended.',
  });

  let executed = 0;
  let recoveredRevenue = 0;
  for (const opp of highConfidence.slice(0, 2)) {
    const rc = await RecoveryCase.findOne({ transactionId: opp.transactionId });
    if (rc) {
      const result = await executeRecoveryAction(
        rc._id.toString(),
        opp.action,
        userId,
        userName,
        true
      );
      if (result.recovered) {
        executed++;
        recoveredRevenue += opp.amount;
      }
    }
  }

  steps.push({
    step: 7,
    title: 'Simulate Execution',
    status: 'completed',
    detail: `Executed ${executed} simulated recovery actions.`,
  });

  const potentialRevenue = opportunities.reduce(
    (sum, o) => sum + Math.round(o.amount * (o.score / 100)),
    0
  );

  steps.push({
    step: 8,
    title: 'Revenue Impact',
    status: 'completed',
    detail: `Potential recoverable: ₹${potentialRevenue.toLocaleString('en-IN')}. Simulated recovered: ₹${recoveredRevenue.toLocaleString('en-IN')}.`,
  });

  await ActionLog.create({
    actionId: `ACT-${uuidv4().slice(0, 8).toUpperCase()}`,
    actionType: 'demo_scenario',
    performedBy: userId,
    performedByName: userName,
    target: 'demo_scenario',
    status: 'success',
    result: `Demo scenario completed. ${highConfidence.length} opportunities identified.`,
    metadata: { steps, opportunities, recoveredRevenue, potentialRevenue },
  });

  return {
    steps,
    summary: {
      totalFailed: failedCount,
      analyzed: opportunities.length,
      highConfidence: highConfidence.length,
      potentialRevenue,
      simulatedRecovered: recoveredRevenue,
      opportunities,
    },
  };
}
