import { Payment } from '../../models/Payment.js';
import { RecoveryCase } from '../../models/RecoveryCase.js';
import { Customer } from '../../models/Customer.js';

export async function getDashboardSummary() {
  const [
    failedPayments,
    recoveredPayments,
    highPriorityCases,
    failureReasonAgg,
    actionAgg,
    probabilityBuckets,
  ] = await Promise.all([
    Payment.find({ status: { $in: ['failed', 'recovery_in_progress'] } }).lean(),
    Payment.find({ status: 'recovered' }).lean(),
    RecoveryCase.countDocuments({ priority: { $in: ['critical', 'high'] }, status: 'pending' }),
    Payment.aggregate([
      { $match: { status: 'failed' } },
      { $group: { _id: '$failureReason', count: { $sum: 1 }, amount: { $sum: '$amount' } } },
      { $sort: { count: -1 } },
    ]),
    RecoveryCase.aggregate([
      { $group: { _id: '$recommendedAction', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    RecoveryCase.aggregate([
      {
        $bucket: {
          groupBy: '$recoveryProbability',
          boundaries: [0, 21, 41, 61, 81, 101],
          default: 'Other',
          output: { count: { $sum: 1 } },
        },
      },
    ]),
  ]);

  const failedRevenue = failedPayments.reduce((s, p) => s + p.amount, 0);
  const recoveredRevenue = recoveredPayments.reduce((s, p) => s + p.amount, 0);

  const recoveryCases = await RecoveryCase.find({
    status: { $in: ['pending', 'approved', 'executed'] },
  }).lean();

  const potentialRevenue = recoveryCases.reduce(
    (s, c) => s + c.estimatedRecoverableAmount,
    0
  );

  const totalFailedCount = failedPayments.length;
  const totalRecoveredCount = recoveredPayments.length;
  const recoveryRate =
    totalFailedCount + totalRecoveredCount > 0
      ? (totalRecoveredCount / (totalFailedCount + totalRecoveredCount)) * 100
      : 0;

  return {
    failedRevenue,
    potentialRevenue,
    recoveredRevenue,
    recoveryRate: Math.round(recoveryRate * 10) / 10,
    highPriorityCases,
    failedPaymentCount: totalFailedCount,
    recoveredPaymentCount: totalRecoveredCount,
    failureReasons: failureReasonAgg.map((r) => ({
      reason: r._id || 'unknown',
      count: r.count,
      amount: r.amount,
    })),
    recoveryActions: actionAgg.map((a) => ({
      action: a._id,
      count: a.count,
    })),
    probabilityDistribution: probabilityBuckets.map((b) => ({
      range: formatBucket(b._id),
      count: b.count,
    })),
  };
}

function formatBucket(id: number | string): string {
  const ranges: Record<number, string> = {
    0: '0-20',
    21: '21-40',
    41: '41-60',
    61: '61-80',
    81: '81-100',
  };
  return typeof id === 'number' ? ranges[id] || String(id) : String(id);
}

export async function getAnalytics(dateFrom?: Date, dateTo?: Date) {
  const dateFilter: Record<string, unknown> = {};
  if (dateFrom || dateTo) {
    dateFilter.createdAt = {};
    if (dateFrom) (dateFilter.createdAt as Record<string, Date>).$gte = dateFrom;
    if (dateTo) (dateFilter.createdAt as Record<string, Date>).$lte = dateTo;
  }

  const payments = await Payment.find(dateFilter).lean();
  const recoveryCases = await RecoveryCase.find(
    dateFrom || dateTo ? { createdAt: dateFilter.createdAt } : {}
  ).lean();

  const totalVolume = payments.reduce((s, p) => s + p.amount, 0);
  const failed = payments.filter((p) => p.status === 'failed');
  const recovered = payments.filter((p) => p.status === 'recovered');
  const failedVolume = failed.reduce((s, p) => s + p.amount, 0);
  const recoveredVolume = recovered.reduce((s, p) => s + p.amount, 0);
  const potentialVolume = recoveryCases.reduce((s, c) => s + c.estimatedRecoverableAmount, 0);

  const byMethod = await Payment.aggregate([
    { $match: { status: { $in: ['failed', 'recovered'] }, ...dateFilter } },
    {
      $group: {
        _id: '$paymentMethod',
        failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
        recovered: { $sum: { $cond: [{ $eq: ['$status', 'recovered'] }, 1, 0] } },
        failedAmount: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, '$amount', 0] } },
        recoveredAmount: { $sum: { $cond: [{ $eq: ['$status', 'recovered'] }, '$amount', 0] } },
      },
    },
  ]);

  const bySegment = await Customer.aggregate([
    {
      $bucket: {
        groupBy: '$lifetimeValue',
        boundaries: [0, 10000, 50000, 100000, 1000000],
        default: 'Other',
        output: { count: { $sum: 1 }, avgLTV: { $avg: '$lifetimeValue' } },
      },
    },
  ]);

  const dailyTrend = await Payment.aggregate([
    { $match: { status: { $in: ['failed', 'recovered'] }, ...dateFilter } },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          status: '$status',
        },
        amount: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.date': 1 } },
  ]);

  const trendMap = new Map<string, { date: string; failed: number; recovered: number; potential: number }>();
  for (const item of dailyTrend) {
    const date = item._id.date;
    if (!trendMap.has(date)) {
      trendMap.set(date, { date, failed: 0, recovered: 0, potential: 0 });
    }
    const entry = trendMap.get(date)!;
    if (item._id.status === 'failed') entry.failed = item.amount;
    if (item._id.status === 'recovered') entry.recovered = item.amount;
  }

  for (const rc of recoveryCases) {
    const date = rc.createdAt.toISOString().slice(0, 10);
    if (!trendMap.has(date)) {
      trendMap.set(date, { date, failed: 0, recovered: 0, potential: 0 });
    }
    trendMap.get(date)!.potential += rc.estimatedRecoverableAmount;
  }

  const topFailureReasons = await Payment.aggregate([
    { $match: { status: 'failed', ...dateFilter } },
    { $group: { _id: '$failureReason', count: { $sum: 1 }, amount: { $sum: '$amount' } } },
    { $sort: { amount: -1 } },
    { $limit: 10 },
  ]);

  return {
    totalPaymentVolume: totalVolume,
    failedPaymentVolume: failedVolume,
    failedRevenue: failedVolume,
    recoveryRevenue: recoveredVolume,
    potentialRevenue: potentialVolume,
    recoveryRate:
      failed.length + recovered.length > 0
        ? Math.round((recovered.length / (failed.length + recovered.length)) * 1000) / 10
        : 0,
    averageTransaction: payments.length > 0 ? Math.round(totalVolume / payments.length) : 0,
    paymentCount: payments.length,
    failedCount: failed.length,
    recoveredCount: recovered.length,
    recoveryByPaymentMethod: byMethod,
    recoveryByCustomerSegment: bySegment.map((s) => ({
      segment: formatSegment(s._id),
      count: s.count,
      avgLTV: Math.round(s.avgLTV),
    })),
    dailyTrend: Array.from(trendMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    topFailureReasons: topFailureReasons.map((r) => ({
      reason: r._id || 'unknown',
      count: r.count,
      amount: r.amount,
    })),
  };
}

function formatSegment(id: number): string {
  const map: Record<number, string> = {
    0: 'Low LTV (<₹10K)',
    10000: 'Mid LTV (₹10K-50K)',
    50000: 'High LTV (₹50K-1L)',
    100000: 'Premium (₹1L+)',
  };
  return map[id] || 'Other';
}

export async function getRevenueAnalytics() {
  const summary = await getDashboardSummary();
  return {
    failedRevenue: summary.failedRevenue,
    potentiallyRecoverableRevenue: summary.potentialRevenue,
    recoveredRevenue: summary.recoveredRevenue,
    recoveryRate: summary.recoveryRate,
    failedPaymentCount: summary.failedPaymentCount,
    highPriorityCases: summary.highPriorityCases,
    topFailureReasons: summary.failureReasons.slice(0, 5),
    recoveryTrend: summary.probabilityDistribution,
  };
}
