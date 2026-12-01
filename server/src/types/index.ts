export type UserRole = 'admin' | 'analyst';

export type PaymentStatus =
  | 'success'
  | 'failed'
  | 'pending'
  | 'recovery_in_progress'
  | 'recovered'
  | 'abandoned';

export type FailureReason =
  | 'insufficient_funds'
  | 'card_expired'
  | 'bank_declined'
  | 'network_error'
  | 'authentication_failed'
  | 'limit_exceeded'
  | 'temporary_bank_error'
  | 'unknown';

export type RecoveryPriority = 'critical' | 'high' | 'medium' | 'low';

export type RecoveryAction =
  | 'retry_payment'
  | 'send_reminder'
  | 'generate_payment_link'
  | 'offer_discount'
  | 'escalate_to_human'
  | 'no_action';

export type RecoveryCaseStatus =
  | 'pending'
  | 'approved'
  | 'executed'
  | 'recovered'
  | 'failed'
  | 'escalated';

export type RiskLevel = 'low' | 'medium' | 'high';

export type ProbabilityClassification = 'Low' | 'Medium' | 'High' | 'Very High';

export interface RecoveryScoreResult {
  score: number;
  confidence: number;
  factors: {
    positive: string[];
    negative: string[];
  };
  classification: ProbabilityClassification;
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown[];
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface ToolCallRecord {
  name: string;
  arguments: Record<string, unknown>;
  result: unknown;
  durationMs: number;
  status: 'success' | 'error';
}

export interface AgentChatResponse {
  message: string;
  runId: string;
  toolsCalled: ToolCallRecord[];
  requiresConfirmation?: boolean;
  pendingActions?: Array<{
    recoveryCaseId: string;
    actionType: RecoveryAction;
    transactionId: string;
    amount: number;
  }>;
}
