import { describe, it, expect } from 'vitest';
import { AnalyzerEvidence } from './analyzer.evidence.js';
import type { RuleMatch } from './analyzer.types.js';

describe('AnalyzerEvidence', () => {
  const evidenceExtractor = new AnalyzerEvidence();

  it('preserves original 1-indexed line numbers faithfully', () => {
    const matches: RuleMatch[] = [
      {
        rule: {
          id: 'TEST_RULE',
          category: 'TEST_FAILURE',
          name: 'Assertion Error',
          description: '',
          patterns: [],
          specificity: 90,
          severity: 'HIGH',
          defaultRecommendations: []
        },
        lineNumber: 42,
        lineContent: 'AssertionError: expected false to be true',
        matchedPattern: 'AssertionError',
        contribution: 'DIRECT'
      }
    ];

    const evidence = evidenceExtractor.extractEvidence('TEST_FAILURE', matches);
    expect(evidence).toHaveLength(1);
    expect(evidence[0].lineNumber).toBe(42);
    expect(evidence[0].content).toBe('AssertionError: expected false to be true');
    expect(evidence[0].matchedPattern).toBe('Assertion Error');
    expect(evidence[0].contribution).toBe('DIRECT');
  });

  it('deduplicates multiple matches on the same line, retaining highest specificity', () => {
    const matches: RuleMatch[] = [
      {
        rule: {
          id: 'GENERIC_BUILD',
          category: 'BUILD_OR_COMPILATION',
          name: 'Generic Build Fail',
          description: '',
          patterns: [],
          specificity: 50,
          severity: 'MEDIUM',
          defaultRecommendations: []
        },
        lineNumber: 25,
        lineContent: 'npm run build failed: error TS2322 Type string not assignable',
        matchedPattern: 'build failed',
        contribution: 'SUPPORTING'
      },
      {
        rule: {
          id: 'EXACT_TS_ERROR',
          category: 'BUILD_OR_COMPILATION',
          name: 'TypeScript Compilation Error',
          description: '',
          patterns: [],
          specificity: 95,
          severity: 'HIGH',
          defaultRecommendations: []
        },
        lineNumber: 25,
        lineContent: 'npm run build failed: error TS2322 Type string not assignable',
        matchedPattern: 'TS2322',
        contribution: 'DIRECT'
      }
    ];

    const evidence = evidenceExtractor.extractEvidence('BUILD_OR_COMPILATION', matches);
    expect(evidence).toHaveLength(1);
    expect(evidence[0].lineNumber).toBe(25);
    expect(evidence[0].ruleId).toBe('EXACT_TS_ERROR');
    expect(evidence[0].contribution).toBe('DIRECT');
  });

  it('enforces maximum evidence count bounds (at most 10 items)', () => {
    const matches: RuleMatch[] = [];
    for (let i = 1; i <= 20; i++) {
      matches.push({
        rule: {
          id: `RULE_${i}`,
          category: 'TEST_FAILURE',
          name: `Test Fail ${i}`,
          description: '',
          patterns: [],
          specificity: 80 + (i % 10),
          severity: 'HIGH',
          defaultRecommendations: []
        },
        lineNumber: i * 5,
        lineContent: `FAIL spec/module_${i}.test.ts`,
        matchedPattern: 'FAIL',
        contribution: 'DIRECT'
      });
    }

    const evidence = evidenceExtractor.extractEvidence('TEST_FAILURE', matches);
    expect(evidence.length).toBeLessThanOrEqual(10);
    expect(evidence).toHaveLength(10);
  });

  it('truncates excessively long evidence lines and sets isTruncated flag', () => {
    const longContent = 'Error: ' + 'X'.repeat(600);
    const matches: RuleMatch[] = [
      {
        rule: {
          id: 'LONG_ERR',
          category: 'BUILD_OR_COMPILATION',
          name: 'Long Error',
          description: '',
          patterns: [],
          specificity: 80,
          severity: 'HIGH',
          defaultRecommendations: []
        },
        lineNumber: 10,
        lineContent: longContent,
        matchedPattern: 'Error',
        contribution: 'DIRECT'
      }
    ];

    const evidence = evidenceExtractor.extractEvidence('BUILD_OR_COMPILATION', matches);
    expect(evidence[0].isTruncated).toBe(true);
    expect(evidence[0].content).toContain('[TRUNCATED]');
    expect(evidence[0].content.length).toBeLessThanOrEqual(520);
  });

  it('preserves secret-redacted placeholders without re-introducing raw secrets', () => {
    const sanitizedLine = 'Authentication failed for user admin with token: [REDACTED_GITHUB_TOKEN]';
    const matches: RuleMatch[] = [
      {
        rule: {
          id: 'AUTH_DENIED',
          category: 'PERMISSION_OR_AUTH',
          name: 'Auth Denied',
          description: '',
          patterns: [],
          specificity: 85,
          severity: 'HIGH',
          defaultRecommendations: []
        },
        lineNumber: 18,
        lineContent: sanitizedLine,
        matchedPattern: 'Authentication failed',
        contribution: 'DIRECT'
      }
    ];

    const evidence = evidenceExtractor.extractEvidence('PERMISSION_OR_AUTH', matches);
    expect(evidence[0].content).toContain('[REDACTED_GITHUB_TOKEN]');
    expect(evidence[0].content).toBe(sanitizedLine);
  });
});
