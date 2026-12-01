import { AppError } from './AppError.js';

export function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactCurrency(amount: number, currency = 'INR'): string {
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)}L`;
  }
  if (amount >= 1000) {
    return `₹${(amount / 1000).toFixed(1)}K`;
  }
  return formatCurrency(amount, currency);
}

export function classifyProbability(score: number): 'Low' | 'Medium' | 'High' | 'Very High' {
  if (score <= 30) return 'Low';
  if (score <= 60) return 'Medium';
  if (score <= 80) return 'High';
  return 'Very High';
}

export function mapScoreToPriority(score: number, amount: number): 'critical' | 'high' | 'medium' | 'low' {
  if (score >= 81 && amount >= 10000) return 'critical';
  if (score >= 61 || amount >= 15000) return 'high';
  if (score >= 31) return 'medium';
  return 'low';
}

export function isValidObjectId(id: string): boolean {
  return /^[a-f\d]{24}$/i.test(id);
}

export function assertObjectId(id: string, field = 'id'): void {
  if (!isValidObjectId(id)) {
    throw new AppError('VALIDATION_ERROR', `Invalid ${field}`, 400);
  }
}

export function daysSince(date: Date | null | undefined): number | null {
  if (!date) return null;
  return Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
}
