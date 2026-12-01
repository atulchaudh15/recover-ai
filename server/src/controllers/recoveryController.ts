import { Response, NextFunction } from 'express';
import { RecoveryCase } from '../models/RecoveryCase.js';
import { Customer } from '../models/Customer.js';
import { Payment } from '../models/Payment.js';
import { analyzePayment, upsertRecoveryCase } from '../services/recovery/recoveryService.js';
import { executeRecoveryAction, runDemoScenario } from '../services/recovery/actionExecutor.js';
import { NotFoundError } from '../utils/AppError.js';
import type { AuthRequest } from '../middleware/auth.js';
import { v4 as uuidv4 } from 'uuid';
import { ActionLog } from '../models/ActionLog.js';

export async function getRecoveryCases(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const q = (req as AuthRequest & { validatedQuery: Record<string, unknown> }).validatedQuery;
    const page = Number(q.page) || 1;
    const limit = Number(q.limit) || 20;
    const filter: Record<string, unknown> = {};

    if (q.priority) filter.priority = q.priority;
    if (q.action) filter.recommendedAction = q.action;
    if (q.status) filter.status = q.status;
    if (q.minProbability) filter.recoveryProbability = { $gte: Number(q.minProbability) };
    if (q.maxProbability) {
      filter.recoveryProbability = {
        ...(filter.recoveryProbability as object),
        $lte: Number(q.maxProbability),
      };
    }
    if (q.search) {
      filter.$or = [
        { caseId: { $regex: q.search, $options: 'i' } },
        { transactionId: { $regex: q.search, $options: 'i' } },
        { customerId: { $regex: q.search, $options: 'i' } },
      ];
    }

    const [cases, total] = await Promise.all([
      RecoveryCase.find(filter)
        .sort({ recoveryProbability: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      RecoveryCase.countDocuments(filter),
    ]);

    const customerIds = [...new Set(cases.map((c) => c.customerId))];
    const transactionIds = cases.map((c) => c.transactionId);

    const [customers, payments] = await Promise.all([
      Customer.find({ customerId: { $in: customerIds } }).lean(),
      Payment.find({ transactionId: { $in: transactionIds } }).lean(),
    ]);

    const customerMap = new Map(customers.map((c) => [c.customerId, c]));
    const paymentMap = new Map(payments.map((p) => [p.transactionId, p]));

    const enriched = cases.map((c) => {
      const customer = customerMap.get(c.customerId);
      const payment = paymentMap.get(c.transactionId);
      return { ...c, customerName: customer?.name, paymentAmount: payment?.amount };
    });

    res.json({
      success: true,
      data: { cases: enriched, total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

export async function getRecoveryCaseById(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const recoveryCase = await RecoveryCase.findById(req.params.id).lean();
    if (!recoveryCase) throw new NotFoundError('Recovery case');

    const [customer, payment, actionLogs] = await Promise.all([
      Customer.findOne({ customerId: recoveryCase.customerId }).lean(),
      Payment.findOne({ transactionId: recoveryCase.transactionId }).lean(),
      ActionLog.find({ recoveryCaseId: recoveryCase._id }).sort({ createdAt: -1 }).lean(),
    ]);

    res.json({ success: true, data: { recoveryCase, customer, payment, actionLogs } });
  } catch (err) {
    next(err);
  }
}

export async function analyzeRecoveryCase(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const recoveryCase = await RecoveryCase.findById(req.params.id);
    if (!recoveryCase) throw new NotFoundError('Recovery case');

    const analysis = await analyzePayment(recoveryCase.transactionId);
    const updated = await upsertRecoveryCase(recoveryCase.transactionId);

    res.json({ success: true, data: { analysis, recoveryCase: updated } });
  } catch (err) {
    next(err);
  }
}

export async function executeRecoveryCaseAction(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const result = await executeRecoveryAction(
      String(req.params.id),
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

export async function approveRecoveryCase(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const recoveryCase = await RecoveryCase.findByIdAndUpdate(
      req.params.id,
      { status: 'approved' },
      { new: true }
    );
    if (!recoveryCase) throw new NotFoundError('Recovery case');
    res.json({ success: true, data: recoveryCase });
  } catch (err) {
    next(err);
  }
}

export async function runDemo(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const result = await runDemoScenario(req.user!.userId, req.user!.email);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
