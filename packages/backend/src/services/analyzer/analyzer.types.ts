import type {
  FailureCategory,
  Severity,
  MatchStrength,
  EvidenceSnippet,
  EvidenceContribution,
  AnalysisResult
} from '@deploypulse/shared';
import type { ProcessedJobLog } from '../logs/log.types.js';

export interface AnalysisRule {
  id: string;
  category: FailureCategory;
  name: string;
  description: string;
  patterns: RegExp[];
  specificity: number; // 1 (generic error string) to 100 (exact error code)
  severity: Severity;
  defaultRecommendations: string[];
  contribution?: EvidenceContribution;
}

export interface RuleMatch {
  rule: AnalysisRule;
  lineNumber: number;
  lineContent: string;
  matchedPattern: string;
  contribution: EvidenceContribution;
}

export interface CategoryScore {
  category: FailureCategory;
  categoryDisplayName: string;
  totalScore: number;
  maxSpecificity: number;
  matchCount: number;
  matches: RuleMatch[];
  severity: Severity;
}

export interface ScoringResult {
  winningCategory: FailureCategory;
  categoryDisplayName: string;
  matchStrength: MatchStrength;
  severity: Severity;
  isAmbiguous: boolean;
  competingCategory?: FailureCategory;
  competingCategoryDisplayName?: string;
  margin: number;
  topScore: number;
  categoryScores: CategoryScore[];
}

export interface FailureSummaryContext {
  category: FailureCategory;
  categoryDisplayName: string;
  matchStrength: MatchStrength;
  severity: Severity;
  isAmbiguous: boolean;
  competingCategoryDisplayName?: string;
  topMatches: RuleMatch[];
  totalLines: number;
  jobName: string;
}

export interface AnalyzerEngineOptions {
  maxEvidenceCount?: number;
  ambiguityMarginThreshold?: number;
  minScoreForMedium?: number;
  minScoreForHigh?: number;
}

export type {
  FailureCategory,
  Severity,
  MatchStrength,
  EvidenceSnippet,
  EvidenceContribution,
  AnalysisResult,
  ProcessedJobLog
};
