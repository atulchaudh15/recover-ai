import { Response, NextFunction } from 'express';
import { Customer } from '../models/Customer.js';
import { Payment } from '../models/Payment.js';
import { RecoveryCase } from '../models/RecoveryCase.js';
import { NotFoundError } from '../utils/AppError.js';
import type { AuthRequest } from '../middleware/auth.js';

export async function getCustomers(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const q = (req as AuthRequest & { validatedQuery: Record<string, unknown> }).validatedQuery;
    const page = Number(q.page) || 1;
    const limit = Number(q.limit) || 20;
    const filter: Record<string, unknown> = {};

    if (q.search) {
      filter.$or = [
        { name: { $regex: q.search, $options: 'i' } },
        { email: { $regex: q.search, $options: 'i' } },
        { customerId: { $regex: q.search, $options: 'i' } },
      ];
    }

    const [customers, total] = await Promise.all([
      Customer.find(filter)
        .sort({ lifetimeValue: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Customer.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        customers: customers.map((c) => ({
          ...c,
          successRate:
            c.totalTransactions > 0
              ? Math.round((c.successfulTransactions / c.totalTransactions) * 100)
              : 0,
          failureRate:
            c.totalTransactions > 0
              ? Math.round((c.failedTransactions / c.totalTransactions) * 100)
              : 0,
        })),
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCustomerById(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const customer = await Customer.findById(req.params.id).lean();
    if (!customer) throw new NotFoundError('Customer');

    const [payments, recoveryCases] = await Promise.all([
      Payment.find({ customerId: customer.customerId }).sort({ createdAt: -1 }).limit(50).lean(),
      RecoveryCase.find({ customerId: customer.customerId }).sort({ createdAt: -1 }).lean(),
    ]);

    const insights = {
      successRate:
        customer.totalTransactions > 0
          ? Math.round((customer.successfulTransactions / customer.totalTransactions) * 100)
          : 0,
      avgRecoveryProbability:
        recoveryCases.length > 0
          ? Math.round(
              recoveryCases.reduce((s, c) => s + c.recoveryProbability, 0) / recoveryCases.length
            )
          : 0,
      totalRecoveryPotential: recoveryCases.reduce((s, c) => s + c.estimatedRecoverableAmount, 0),
      riskProfile: customer.riskLevel,
    };

    res.json({
      success: true,
      data: { customer, payments, recoveryCases, insights },
    });
  } catch (err) {
    next(err);
  }
}
