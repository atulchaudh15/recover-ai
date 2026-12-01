import mongoose, { Schema, Document } from 'mongoose';
import type { ToolCallRecord } from '../types/index.js';

export interface IAgentRun extends Document {
  runId: string;
  userId: mongoose.Types.ObjectId;
  request: string;
  toolsCalled: ToolCallRecord[];
  reasoningSummary: string;
  finalDecision: string;
  confidence: number;
  executionStatus: 'success' | 'partial' | 'failed';
  duration: number;
  response: string;
  createdAt: Date;
  pendingAction?: any;
}

const agentRunSchema = new Schema<IAgentRun>(
  {
    runId: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    request: { type: String, required: true },
    toolsCalled: [
      {
        name: String,
        arguments: Schema.Types.Mixed,
        result: Schema.Types.Mixed,
        durationMs: Number,
        status: { type: String, enum: ['success', 'error'] },
      },
    ],
    reasoningSummary: { type: String, default: '' },
    finalDecision: { type: String, default: '' },
    confidence: { type: Number, default: 0 },
    executionStatus: { type: String, enum: ['success', 'partial', 'failed'], default: 'success' },
    duration: { type: Number, default: 0 },
    response: { type: String, default: '' },
    pendingAction: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AgentRun = mongoose.model<IAgentRun>('AgentRun', agentRunSchema);
