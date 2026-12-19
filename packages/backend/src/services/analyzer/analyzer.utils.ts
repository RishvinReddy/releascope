import { randomUUID } from 'crypto';
import type { FailureCategory } from '@deploypulse/shared';
import { ANALYZER_CONSTANTS } from './analyzer.constants.js';

/**
 * Truncate an evidence line if it exceeds max character bounds, appending a clean indicator.
 */
export function truncateEvidenceLine(
  line: string,
  maxLength: number = ANALYZER_CONSTANTS.MAX_EVIDENCE_LINE_LENGTH
): { text: string; isTruncated: boolean } {
  if (!line || line.length <= maxLength) {
    return { text: line, isTruncated: false };
  }
  return {
    text: `${line.slice(0, maxLength)} ... [TRUNCATED]`,
    isTruncated: true
  };
}

/**
 * Generate a unique, deterministic identifier for an analysis execution.
 */
export function generateAnalysisId(): string {
  return `an_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

/**
 * Retrieve the canonical human-readable display label for a category.
 */
export function getCategoryDisplayName(category: FailureCategory): string {
  return ANALYZER_CONSTANTS.CATEGORY_LABELS[category] || category;
}
