import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Payment } from '../models/Payment.js';
import { Customer } from '../models/Customer.js';
import { RecoveryCase } from '../models/RecoveryCase.js';
import { analyzePayment, upsertRecoveryCase } from '../services/recovery/recoveryService.js';
import { executeRecoveryAction } from '../services/recovery/actionExecutor.js';
import { executeTool } from '../services/ai/tools/agentTools.js';
import { NotFoundError } from '../utils/AppError.js';
import type { AuthRequest } from '../middleware/auth.js';
import { v4 as uuidv4 } from 'uuid';
import { ActionLog } from '../models/ActionLog.js';

export async function getPayments(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const q = (req as AuthRequest & { validatedQuery: Record<string, unknown> }).validatedQuery;
    const page = Number(q.page) || 1;
    const limit = Number(q.limit) || 20;
    const filter: Record<string, unknown> = {};

    if (q.status) filter.status = q.status;
    else filter.status = { $in: ['failed', 'recovery_in_progress', 'recovered', 'abandoned'] };
    if (q.failureReason) filter.failureReason = q.failureReason;
    if (q.minAmount || q.maxAmount) {
      filter.amount = {};
      if (q.minAmount) (filter.amount as Record<string, number>).$gte = Number(q.minAmount);
      if (q.maxAmount) (filter.amount as Record<string, number>).$lte = Number(q.maxAmount);
    }
    if (q.dateFrom || q.dateTo) {
      filter.createdAt = {};
      if (q.dateFrom) (filter.createdAt as Record<string, Date>).$gte = new Date(q.dateFrom as string);
      if (q.dateTo) (filter.createdAt as Record<string, Date>).$lte = new Date(q.dateTo as string);
    }
    if (q.search) {
      filter.$or = [
        { transactionId: { $regex: q.search, $options: 'i' } },
        { customerId: { $regex: q.search, $options: 'i' } },
      ];
    }
    
    if (q.priority) {
      const priorityCases = await RecoveryCase.find({ priority: q.priority }).select('transactionId').lean();
      const txIds = priorityCases.map((c) => c.transactionId);
      filter.transactionId = { $in: txIds };
    }

    const sortField = (q.sortBy as string) || 'createdAt';
    const sortOrder = q.sortOrder === 'asc' ? 1 : -1;

    const [payments, total] = await Promise.all([
      Payment.find(filter)
        .sort({ [sortField]: sortOrder })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Payment.countDocuments(filter),
    ]);

    const customerIds = [...new Set(payments.map((p) => p.customerId))];
    const transactionIds = payments.map((p) => p.transactionId);

    const [customers, recoveryCases] = await Promise.all([
      Customer.find({ customerId: { $in: customerIds } }).lean(),
      RecoveryCase.find({ transactionId: { $in: transactionIds } }).lean(),
    ]);

    const customerMap = new Map(customers.map((c) => [c.customerId, c]));
    const caseMap = new Map(recoveryCases.map((rc) => [rc.transactionId, rc]));

    const enriched = payments.map((p) => {
      const customer = customerMap.get(p.customerId);
      const recoveryCase = caseMap.get(p.transactionId);
      return {
        ...p,
        customerName: customer?.name,
        recoveryProbability: recoveryCase?.recoveryProbability,
        priority: recoveryCase?.priority,
        recommendedAction: recoveryCase?.recommendedAction,
        recoveryCaseId: recoveryCase?._id,
        recoveryStatus: recoveryCase?.status,
      };
    });

    res.json({
      success: true,
      data: { payments: enriched, total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

export async function getPaymentById(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const payment = await Payment.findById(req.params.id).lean();
    if (!payment) throw new NotFoundError('Payment');

    const [customer, recoveryCase, customerPayments, actionLogs] = await Promise.all([
      Customer.findOne({ customerId: payment.customerId }).lean(),
      RecoveryCase.findOne({ transactionId: payment.transactionId }).lean(),
      Payment.find({ customerId: payment.customerId }).sort({ createdAt: -1 }).limit(20).lean(),
      ActionLog.find({ target: payment.transactionId }).sort({ createdAt: -1 }).limit(10).lean(),
    ]);

    res.json({
      success: true,
      data: {
        payment,
        customer,
        recoveryCase,
        customerPayments,
        actionLogs,
        successfulPayments: customerPayments.filter((p) => p.status === 'success' || p.status === 'recovered'),
        failedPayments: customerPayments.filter((p) => p.status === 'failed'),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function analyzePaymentById(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const payment = await Payment.findById(req.params.id).lean();
    if (!payment) throw new NotFoundError('Payment');

    const analysis = await analyzePayment(payment.transactionId);
    const recoveryCase = await upsertRecoveryCase(payment.transactionId);

    await ActionLog.create({
      actionId: `ACT-${uuidv4().slice(0, 8).toUpperCase()}`,
      recoveryCaseId: recoveryCase._id,
      actionType: 'ai_analysis',
      performedBy: req.user!.userId,
      performedByName: req.user!.email,
      target: payment.transactionId,
      status: 'success',
      result: `AI analysis completed. Recovery probability: ${analysis.recoveryScore.score}%`,
    });

    res.json({ success: true, data: { analysis, recoveryCase } });
  } catch (err) {
    next(err);
  }
}

export async function generateMessage(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const payment = await Payment.findById(req.params.id).lean();
    if (!payment) throw new NotFoundError('Payment');

    const recoveryCase = await RecoveryCase.findOne({ transactionId: payment.transactionId });
    const action = recoveryCase?.recommendedAction || 'send_reminder';

    const result = await executeTool(
      'generate_recovery_message',
      {
        customerId: payment.customerId,
        transactionId: payment.transactionId,
        recoveryAction: action,
        tone: req.body.tone || 'professional',
      },
      { userId: req.user!.userId, userName: req.user!.email }
    );

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function executePaymentAction(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const payment = await Payment.findById(req.params.id).lean();
    if (!payment) throw new NotFoundError('Payment');

    let recoveryCaseId: string;

const existingRecoveryCase = await RecoveryCase.findOne({
  transactionId: payment.transactionId,
});

if (existingRecoveryCase) {
  recoveryCaseId = existingRecoveryCase._id.toString();
} else {
  const createdRecoveryCase = await upsertRecoveryCase(
    payment.transactionId
  );

  if (!createdRecoveryCase) {
    throw new NotFoundError('Recovery case');
  }

  recoveryCaseId = createdRecoveryCase._id.toString();
}

const result = await executeRecoveryAction(
  recoveryCaseId,
  req.body.actionType,
  req.user!.userId,
  req.user!.email,
  req.body.confirmed
);

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
