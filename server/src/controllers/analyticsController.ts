import { Response, NextFunction } from 'express';
import { getDashboardSummary, getAnalytics } from '../services/analytics/analyticsService.js';
import { ActionLog } from '../models/ActionLog.js';
import { runAgentChat, getAgentRun } from '../services/ai/agentService.js';
import type { AuthRequest } from '../middleware/auth.js';
import mongoose from 'mongoose';
import { env, isAiConfigured } from '../config/env.js';

export async function dashboardSummary(_req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const summary = await getDashboardSummary();
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
}

export async function analytics(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const q = (req as AuthRequest & { validatedQuery: Record<string, unknown> }).validatedQuery;
    const dateFrom = q.dateFrom ? new Date(q.dateFrom as string) : undefined;
    const dateTo = q.dateTo ? new Date(q.dateTo as string) : undefined;
    const data = await getAnalytics(dateFrom, dateTo);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function auditLogs(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const q = (req as AuthRequest & { validatedQuery: Record<string, unknown> }).validatedQuery;
    const page = Number(q.page) || 1;
    const limit = Number(q.limit) || 30;

    const [logs, total] = await Promise.all([
      ActionLog.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ActionLog.countDocuments(),
    ]);

    res.json({
      success: true,
      data: { logs, total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
}

export async function agentChat(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const result = await runAgentChat(
      req.body.message,
      req.user!.userId,
      req.user!.email,
      req.body.history || [],
      req.requestId
    );
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function agentRun(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const run = await getAgentRun(String(req.params.id));
    if (!run) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Agent run not found' },
      });
    }
    res.json({ success: true, data: run });
  } catch (err) {
    next(err);
  }
}

export async function healthCheck(_req: AuthRequest, res: Response) {
  const dbState = mongoose.connection.readyState;
  res.json({
    status: 'ok',
    database: dbState === 1 ? 'connected' : 'disconnected',
    ai: isAiConfigured() ? 'configured' : 'demo_fallback',
    demoMode: env.DEMO_MODE,
  });
}
