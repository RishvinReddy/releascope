import { describe, it, expect } from 'vitest';
import { AnalyzerScoring } from './analyzer.scoring.js';
import { ALL_ANALYSIS_RULES } from './rules/index.js';
import type { RuleMatch } from './analyzer.types.js';

describe('AnalyzerScoring', () => {
  const scoring = new AnalyzerScoring();

  it('prioritizes high specificity over raw repetition', () => {
    // Rule A: Generic exit code (specificity 15) matching 10 times
    // Rule B: Exact TypeScript TS2322 error (specificity 95) matching 1 time
    const lines = [
      '2026-10-30T10:00:00Z Starting pipeline',
      'src/app.ts:14:5 - error TS2322: Type "string" is not assignable to type "number"',
      'Process completed with exit code 1',
      'Process completed with exit code 1',
      'Process completed with exit code 1',
      'Process completed with exit code 1',
      'Process completed with exit code 1'
    ];

    const matches = scoring.matchRulesAgainstLines(lines, ALL_ANALYSIS_RULES);
    const scores = scoring.computeCategoryScores(matches);
    const result = scoring.evaluateScoring(scores);

    expect(result.winningCategory).toBe('BUILD_OR_COMPILATION');
    expect(result.matchStrength).toBe('HIGH');
    expect(result.topScore).toBeGreaterThan(70);
  });

  it('detects ambiguous evidence and downgrades match strength', () => {
    // Equal evidence for Dependency error and Build error
    const fakeDependencyMatch: RuleMatch = {
      rule: {
        id: 'DEP_MOCK',
        category: 'DEPENDENCY_ERROR',
        name: 'Mock Dep Error',
        description: '',
        patterns: [],
        specificity: 80,
        severity: 'HIGH',
        defaultRecommendations: []
      },
      lineNumber: 10,
      lineContent: 'npm ERR! code ERESOLVE',
      matchedPattern: 'ERESOLVE',
      contribution: 'DIRECT'
    };

    const fakeBuildMatch: RuleMatch = {
      rule: {
        id: 'BUILD_MOCK',
        category: 'BUILD_OR_COMPILATION',
        name: 'Mock Build Error',
        description: '',
        patterns: [],
        specificity: 80,
        severity: 'HIGH',
        defaultRecommendations: []
      },
      lineNumber: 15,
      lineContent: 'error TS2322: Type mismatch',
      matchedPattern: 'TS2322',
      contribution: 'DIRECT'
    };

    const scores = scoring.computeCategoryScores([fakeDependencyMatch, fakeBuildMatch]);
    const result = scoring.evaluateScoring(scores);

    expect(result.isAmbiguous).toBe(true);
    expect(result.competingCategory).toBeDefined();
    // Because of ambiguity, match strength must be downgraded from HIGH to MEDIUM
    expect(result.matchStrength).toBe('MEDIUM');
  });

  it('falls back to UNKNOWN with LOW match strength when no rules match', () => {
    const cleanLines = [
      '2026-10-30T12:00:00Z Info: Starting build',
      '2026-10-30T12:01:00Z Done in 10s'
    ];

    const matches = scoring.matchRulesAgainstLines(cleanLines, ALL_ANALYSIS_RULES);
    const scores = scoring.computeCategoryScores(matches);
    const result = scoring.evaluateScoring(scores);

    expect(result.winningCategory).toBe('UNKNOWN');
    expect(result.matchStrength).toBe('LOW');
    expect(result.severity).toBe('LOW');
  });

  it('correctly handles empty lines input', () => {
    const matches = scoring.matchRulesAgainstLines([], ALL_ANALYSIS_RULES);
    expect(matches).toHaveLength(0);

    const scores = scoring.computeCategoryScores([]);
    const result = scoring.evaluateScoring(scores);

    expect(result.winningCategory).toBe('UNKNOWN');
    expect(result.matchStrength).toBe('LOW');
  });
});
