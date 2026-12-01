import { v4 as uuidv4 } from 'uuid';
import { aiProvider, type ChatMessage } from './aiProvider.js';
import { toolDefinitions, executeTool } from './tools/agentTools.js';
import { SYSTEM_PROMPT } from '../../prompts/systemPrompt.js';
import { AgentRun } from '../../models/AgentRun.js';
import { env, isAiConfigured } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import type { ToolCallRecord, AgentChatResponse } from '../../types/index.js';
import { Payment } from '../../models/Payment.js';
import { RecoveryCase } from '../../models/RecoveryCase.js';
import { getRevenueAnalytics } from '../analytics/analyticsService.js';

const MAX_TOOL_ITERATIONS = 8;

export async function runAgentChat(
  userMessage: string,
  userId: string,
  userName: string,
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [],
  requestId?: string
): Promise<AgentChatResponse> {
  const start = Date.now();
  const runId = `RUN-${uuidv4().slice(0, 8).toUpperCase()}`;
  const toolsCalled: ToolCallRecord[] = [];

  if (!isAiConfigured()) {
    const fallbackResponse = await runFallbackAgent(userMessage, userId, userName, runId, toolsCalled);
    await saveAgentRun(runId, userId, userMessage, toolsCalled, fallbackResponse.message, start, 'partial');
    return fallbackResponse;
  }

  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...conversationHistory.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage },
  ];

  let finalMessage = '';
  let iterations = 0;

  while (iterations < MAX_TOOL_ITERATIONS) {
    iterations++;
    const response = await aiProvider.chat(messages, toolDefinitions, requestId);

    if (response.toolCalls.length === 0) {
      finalMessage = response.content || 'I completed the analysis. Let me know if you need more details.';
      break;
    }

    messages.push({
      role: 'assistant',
      content: response.content || '',
    });

    for (const toolCall of response.toolCalls) {
      const toolStart = Date.now();
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(toolCall.function.arguments);
      } catch {
        args = {};
      }

      try {
        const result = await executeTool(toolCall.function.name, args, { userId, userName });
        toolsCalled.push({
          name: toolCall.function.name,
          arguments: args,
          result,
          durationMs: Date.now() - toolStart,
          status: 'success',
        });
        messages.push({
          role: 'tool',
          content: JSON.stringify(result),
          tool_call_id: toolCall.id,
          name: toolCall.function.name,
        });
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Tool execution failed';
        toolsCalled.push({
          name: toolCall.function.name,
          arguments: args,
          result: { error: errorMsg },
          durationMs: Date.now() - toolStart,
          status: 'error',
        });
        messages.push({
          role: 'tool',
          content: JSON.stringify({ error: errorMsg }),
          tool_call_id: toolCall.id,
          name: toolCall.function.name,
        });
      }
    }

    if (response.finishReason === 'stop') break;
  }

  if (!finalMessage) {
    const summaryResponse = await aiProvider.chat(
      [
        ...messages,
        {
          role: 'user',
          content: 'Summarize your findings concisely for the business user. Include key metrics and recommended actions.',
        },
      ],
      undefined,
      requestId
    );
    finalMessage = summaryResponse.content || buildToolSummary(toolsCalled);
  }

  let reasoningSummary = 'Analysis completed.';
  if (isAiConfigured()) {
    try {
      const summaryResp = await aiProvider.chat([
        ...messages,
        { role: 'user', content: 'In 2-3 sentences, summarize the business reasoning for your recommended action based on the customer profile and payment history.' }
      ], undefined, requestId);
      if (summaryResp.content) reasoningSummary = summaryResp.content;
    } catch {}
  } else {
     reasoningSummary = buildToolSummary(toolsCalled);
  }

  let pendingAction = undefined;
  const executeCall = toolsCalled.find(t => t.name === 'execute_recovery_action');
  if (executeCall && executeCall.result && (executeCall.result as any).requiresConfirmation) {
    pendingAction = {
      actionType: executeCall.arguments.actionType,
      recoveryCaseId: executeCall.arguments.recoveryCaseId,
      message: (executeCall.result as any).message,
    };
  }

  await saveAgentRun(runId, userId, userMessage, toolsCalled, finalMessage, start, 'success', reasoningSummary, pendingAction);

  return {
    message: finalMessage,
    runId,
    toolsCalled,
  };
}

async function runFallbackAgent(
  userMessage: string,
  userId: string,
  userName: string,
  runId: string,
  toolsCalled: ToolCallRecord[]
): Promise<AgentChatResponse> {
  logger.info('agent_fallback_mode', { demoMode: env.DEMO_MODE });

  const lower = userMessage.toLowerCase();
  const context = { userId, userName };

  if (lower.includes('failed payment') || lower.includes('analyze') || lower.includes('today')) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const toolStart = Date.now();
    const failedResult = await executeTool(
      'get_failed_payments',
      { dateFrom: today.toISOString(), limit: 100 },
      context
    );
    toolsCalled.push({
      name: 'get_failed_payments',
      arguments: { dateFrom: today.toISOString() },
      result: failedResult,
      durationMs: Date.now() - toolStart,
      status: 'success',
    });

    const analyticsStart = Date.now();
    const analytics = await executeTool('get_revenue_analytics', {}, context);
    toolsCalled.push({
      name: 'get_revenue_analytics',
      arguments: {},
      result: analytics,
      durationMs: Date.now() - analyticsStart,
      status: 'success',
    });

    const failed = failedResult as { count: number; totalAmount: number; payments: Array<{ transactionId: string; amount: number }> };
    const highProbCases = await RecoveryCase.find({ recoveryProbability: { $gte: 80 } }).limit(50).lean();
    const potentialRevenue = highProbCases.reduce((s, c) => s + c.estimatedRecoverableAmount, 0);

    const actionCounts = await RecoveryCase.aggregate([
      { $match: { recoveryProbability: { $gte: 80 } } },
      { $group: { _id: '$recommendedAction', count: { $sum: 1 } } },
    ]);

    const actionLines = actionCounts.map((a) => `• ${formatAction(a._id)}: ${a.count}`).join('\n');

    return {
      message: `[DEMO MODE — AI API key not configured. Using tool-based analysis.]\n\nI found ${failed.count} failed transactions worth ₹${failed.totalAmount.toLocaleString('en-IN')}.\n\n${highProbCases.length} transactions have recovery probability above 80%.\n\nPotentially recoverable revenue: ₹${potentialRevenue.toLocaleString('en-IN')}\n\nRecommended actions:\n${actionLines || '• Retry: pending analysis'}\n\nConfigure AI_API_KEY in .env for full LLM-powered agent responses.`,
      runId,
      toolsCalled,
    };
  }

  if (lower.includes('above') && (lower.includes('5000') || lower.includes('₹5'))) {
    const toolStart = Date.now();
    const failedResult = await executeTool('get_failed_payments', { minAmount: 5000, limit: 50 }, context);
    toolsCalled.push({
      name: 'get_failed_payments',
      arguments: { minAmount: 5000 },
      result: failedResult,
      durationMs: Date.now() - toolStart,
      status: 'success',
    });

    const failed = failedResult as { payments: Array<{ transactionId: string; amount: number }> };
    const highProb: Array<{ transactionId: string; amount: number; score: number }> = [];

    for (const p of failed.payments.slice(0, 10)) {
      const scoreStart = Date.now();
      const score = await executeTool('calculate_recovery_probability', { transactionId: p.transactionId }, context);
      toolsCalled.push({
        name: 'calculate_recovery_probability',
        arguments: { transactionId: p.transactionId },
        result: score,
        durationMs: Date.now() - scoreStart,
        status: 'success',
      });
      const s = score as { score: number };
      if (s.score > 80) {
        highProb.push({ transactionId: p.transactionId, amount: p.amount, score: s.score });
      }
    }

    return {
      message: `[DEMO MODE]\n\nFound ${highProb.length} failed payments above ₹5,000 with >80% recovery probability:\n\n${highProb.map((p) => `• ${p.transactionId}: ₹${p.amount.toLocaleString('en-IN')} (${p.score}% probability)`).join('\n') || 'None matched criteria.'}`,
      runId,
      toolsCalled,
    };
  }

  const analyticsStart = Date.now();
  const analytics = await getRevenueAnalytics();
  toolsCalled.push({
    name: 'get_revenue_analytics',
    arguments: {},
    result: analytics,
    durationMs: Date.now() - analyticsStart,
    status: 'success',
  });

  return {
    message: `[DEMO MODE — Configure AI_API_KEY for intelligent responses]\n\nRecoverAI Demo Summary:\n• Failed revenue: ₹${analytics.failedRevenue.toLocaleString('en-IN')}\n• Potentially recoverable: ₹${analytics.potentiallyRecoverableRevenue.toLocaleString('en-IN')}\n• Recovery rate: ${analytics.recoveryRate}%\n• High priority cases: ${analytics.highPriorityCases}\n\nTry: "Analyze today's failed payments and identify the best recovery opportunities."`,
    runId,
    toolsCalled,
  };
}

function buildToolSummary(toolsCalled: ToolCallRecord[]): string {
  const names = toolsCalled.map((t) => t.name).join(', ');
  return `Analysis complete using tools: ${names}. Review the activity panel for details.`;
}

function formatAction(action: string): string {
  return action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

async function saveAgentRun(
  runId: string,
  userId: string,
  request: string,
  toolsCalled: ToolCallRecord[],
  response: string,
  startMs: number,
  status: 'success' | 'partial' | 'failed',
  reasoningSummary: string = '',
  pendingAction?: any
) {
  await AgentRun.create({
    runId,
    userId,
    request,
    toolsCalled,
    reasoningSummary: reasoningSummary || `Executed ${toolsCalled.length} tool calls`,
    finalDecision: toolsCalled.length > 0 ? toolsCalled[toolsCalled.length - 1].name : 'direct_response',
    confidence: toolsCalled.filter((t) => t.status === 'success').length / Math.max(toolsCalled.length, 1) * 100,
    executionStatus: status,
    duration: Date.now() - startMs,
    response,
    pendingAction,
  });
}

export async function getAgentRun(runId: string) {
  return AgentRun.findOne({ runId }).lean();
}
