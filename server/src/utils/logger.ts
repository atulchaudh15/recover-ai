import { randomUUID } from 'crypto';

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

interface LogEntry {
  requestId?: string;
  timestamp: string;
  level: LogLevel;
  operation: string;
  status?: string;
  durationMs?: number;
  meta?: Record<string, unknown>;
}

function formatLog(entry: LogEntry): string {
  return JSON.stringify(entry);
}

export const logger = {
  info(operation: string, meta?: Record<string, unknown>, requestId?: string) {
    console.log(formatLog({ timestamp: new Date().toISOString(), level: 'info', operation, meta, requestId }));
  },
  warn(operation: string, meta?: Record<string, unknown>, requestId?: string) {
    console.warn(formatLog({ timestamp: new Date().toISOString(), level: 'warn', operation, meta, requestId }));
  },
  error(operation: string, meta?: Record<string, unknown>, requestId?: string) {
    console.error(formatLog({ timestamp: new Date().toISOString(), level: 'error', operation, meta, requestId }));
  },
  debug(operation: string, meta?: Record<string, unknown>, requestId?: string) {
    if (process.env.NODE_ENV !== 'production') {
      console.debug(formatLog({ timestamp: new Date().toISOString(), level: 'debug', operation, meta, requestId }));
    }
  },
  timed(operation: string, startMs: number, status: string, meta?: Record<string, unknown>, requestId?: string) {
    this.info(operation, { ...meta, status, durationMs: Date.now() - startMs }, requestId);
  },
};

export function generateRequestId(): string {
  return randomUUID();
}
