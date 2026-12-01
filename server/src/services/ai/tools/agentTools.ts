import { Payment } from '../../../models/Payment.js';
import { Customer } from '../../../models/Customer.js';
import { RecoveryCase } from '../../../models/RecoveryCase.js';

import { analyzePayment, upsertRecoveryCase } from '../../recovery/recoveryService.js';
import {
  calculateRecoveryProbability,
  recommendRecoveryAction,
} from '../../recovery/recoveryEngine.js';

import { getRevenueAnalytics } from '../../analytics/analyticsService.js';
import { executeRecoveryAction } from '../../recovery/actionExecutor.js';

import { AppError, NotFoundError } from '../../../utils/AppError.js';

import {
  SYSTEM_PROMPT,
  RECOVERY_MESSAGE_PROMPT,
} from '../../../prompts/systemPrompt.js';

import { aiProvider } from '../aiProvider.js';
import type {
  ChatMessage,
  ToolDefinition,
} from '../aiProvider.js';

import type { RecoveryAction } from '../../../types/index.js';

export const toolDefinitions: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'get_failed_payments',
      description: 'Retrieve failed payment transactions with optional filters',
      parameters: {
        type: 'object',
        properties: {
          dateFrom: { type: 'string', description: 'ISO date string start' },
          dateTo: { type: 'string', description: 'ISO date string end' },
          minAmount: { type: 'number' },
          maxAmount: { type: 'number' },
          failureReason: { type: 'string' },
          limit: { type: 'number', default: 50 },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_customer_profile',
      description: 'Get customer profile and payment statistics',
      parameters: {
        type: 'object',
        properties: {
          customerId: { type: 'string' },
        },
        required: ['customerId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'analyze_payment',
      description: 'Full analysis of a payment including customer context and recovery score',
      parameters: {
        type: 'object',
        properties: {
          transactionId: { type: 'string' },
        },
        required: ['transactionId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'calculate_recovery_probability',
      description: 'Calculate deterministic recovery probability score for a transaction',
      parameters: {
        type: 'object',
        properties: {
          transactionId: { type: 'string' },
        },
        required: ['transactionId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'recommend_recovery_action',
      description: 'Get recommended recovery action for a transaction',
      parameters: {
        type: 'object',
        properties: {
          transactionId: { type: 'string' },
        },
        required: ['transactionId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'generate_recovery_message',
      description: 'Generate personalized customer recovery message',
      parameters: {
        type: 'object',
        properties: {
          customerId: { type: 'string' },
          transactionId: { type: 'string' },
          recoveryAction: { type: 'string' },
          tone: { type: 'string', enum: ['professional', 'friendly', 'urgent'] },
        },
        required: ['customerId', 'transactionId', 'recoveryAction'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'execute_recovery_action',
      description: 'Execute a simulated recovery action (requires confirmation for sensitive actions)',
      parameters: {
        type: 'object',
        properties: {
          recoveryCaseId: { type: 'string' },
          actionType: { type: 'string' },
        },
        required: ['recoveryCaseId', 'actionType'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_revenue_analytics',
      description: 'Get revenue recovery analytics summary',
      parameters: { type: 'object', properties: {} },
    },
  },
];

export interface ToolContext {
  userId: string;
  userName: string;
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  switch (name) {
    case 'get_failed_payments':
      return getFailedPayments(args);
    case 'get_customer_profile':
      return getCustomerProfile(args.customerId as string);
    case 'analyze_payment':
      return analyzePaymentTool(args.transactionId as string);
    case 'calculate_recovery_probability':
      return calculateProbabilityTool(args.transactionId as string);
    case 'recommend_recovery_action':
      return recommendActionTool(args.transactionId as string);
    case 'generate_recovery_message':
      return generateRecoveryMessage(
        args.customerId as string,
        args.transactionId as string,
        args.recoveryAction as string,
        (args.tone as string) || 'professional'
      );
    case 'execute_recovery_action':
      return executeRecoveryAction(
        args.recoveryCaseId as string,
        args.actionType as RecoveryAction,
        context.userId,
        context.userName,
        false // Agent can NEVER self-confirm an action
      );
    case 'get_revenue_analytics':
      return getRevenueAnalytics();
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

async function getFailedPayments(args: Record<string, unknown>) {
  const filter: Record<string, unknown> = { status: 'failed' };
  if (args.dateFrom || args.dateTo) {
    filter.createdAt = {};
    if (args.dateFrom) (filter.createdAt as Record<string, Date>).$gte = new Date(args.dateFrom as string);
    if (args.dateTo) (filter.createdAt as Record<string, Date>).$lte = new Date(args.dateTo as string);
  }
  if (args.minAmount) filter.amount = { ...(filter.amount as object), $gte: args.minAmount };
  if (args.maxAmount) filter.amount = { ...(filter.amount as object), $lte: args.maxAmount };
  if (args.failureReason) filter.failureReason = args.failureReason;

  const limit = Math.min(Number(args.limit) || 50, 100);
  const payments = await Payment.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  const totalAmount = payments.reduce((s, p) => s + p.amount, 0);

  return {
    count: payments.length,
    totalAmount,
    payments: payments.map((p) => ({
      transactionId: p.transactionId,
      customerId: p.customerId,
      amount: p.amount,
      failureReason: p.failureReason,
      paymentMethod: p.paymentMethod,
      attemptNumber: p.attemptNumber,
      failedAt: p.failedAt,
    })),
  };
}

async function getCustomerProfile(customerId: string) {
  const customer = await Customer.findOne({ customerId }).lean();
  if (!customer) throw new NotFoundError('Customer');

  const recentPayments = await Payment.find({ customerId })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  return {
    customer,
    successRate:
      customer.totalTransactions > 0
        ? Math.round((customer.successfulTransactions / customer.totalTransactions) * 100)
        : 0,
    recentPayments: recentPayments.map((p) => ({
      transactionId: p.transactionId,
      amount: p.amount,
      status: p.status,
      createdAt: p.createdAt,
    })),
  };
}

async function analyzePaymentTool(transactionId: string) {
  const analysis = await analyzePayment(transactionId);
  await upsertRecoveryCase(transactionId);
  return analysis;
}

async function calculateProbabilityTool(transactionId: string) {
  const analysis = await analyzePayment(transactionId);
  return analysis.recoveryScore;
}

async function recommendActionTool(transactionId: string) {
  const analysis = await analyzePayment(transactionId);
  const recoveryCase = await upsertRecoveryCase(transactionId);
  return {
    ...analysis.recommendation,
    recoveryCaseId: recoveryCase._id.toString(),
    estimatedRecoverableAmount: recoveryCase.estimatedRecoverableAmount,
  };
}

async function generateRecoveryMessage(
  customerId: string,
  transactionId: string,
  recoveryAction: string,
  tone: string
) {
  const customer = await Customer.findOne({ customerId }).lean();
  const payment = await Payment.findOne({ transactionId }).lean();
  if (!customer || !payment) throw new NotFoundError('Customer or payment');

  const templateMessage = buildTemplateMessage(customer.name, payment.amount, transactionId, recoveryAction, tone);

  if (aiProvider.isConfigured()) {
    try {
      const response = await aiProvider.chat([
        { role: 'system', content: RECOVERY_MESSAGE_PROMPT },
        {
          role: 'user',
          content: `Customer: ${customer.name}\nTransaction: ${transactionId}\nAmount: ₹${payment.amount}\nAction: ${recoveryAction}\nTone: ${tone}\nFailure reason: ${payment.failureReason}`,
        },
      ]);
      if (response.content) {
        await RecoveryCase.findOneAndUpdate({ transactionId }, { recoveryMessage: response.content });
        return { message: response.content, generatedBy: 'ai' };
      }
    } catch {
      // fall through to template
    }
  }

  await RecoveryCase.findOneAndUpdate({ transactionId }, { recoveryMessage: templateMessage });
  return { message: templateMessage, generatedBy: 'template' };
}

function buildTemplateMessage(
  name: string,
  amount: number,
  transactionId: string,
  action: string,
  tone: string
): string {
  const greeting = tone === 'friendly' ? `Hi ${name}!` : tone === 'urgent' ? `Dear ${name},` : `Hello ${name},`;
  const actionText =
    action === 'retry_payment'
      ? 'We will retry your payment shortly. No action needed from your side.'
      : action === 'generate_payment_link'
        ? 'Please use the secure link below to complete your payment with updated details.'
        : action === 'offer_discount'
          ? 'We have a special offer to help you complete this payment.'
          : 'Please complete your pending payment at your earliest convenience.';

  return `${greeting}\n\nWe noticed your recent payment of ₹${amount.toLocaleString('en-IN')} (Ref: ${transactionId}) was unsuccessful. ${actionText}\n\nIf you need assistance, our support team is here to help.\n\nThank you,\nRecoverAI Payments Team`;
}
