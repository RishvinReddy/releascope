import type { AnalysisRule } from '../analyzer.types.js';

export const UNKNOWN_RULES: AnalysisRule[] = [
  {
    id: 'UNKNOWN_FALLBACK',
    category: 'UNKNOWN',
    name: 'Unrecognized Failure Diagnostic',
    description: 'No known error signature or pattern with sufficient diagnostic specificity was detected in the job log.',
    patterns: [
      // Generic error strings that do not point definitively to a specific category
      /Process completed with exit code [1-9]\d*/i,
      /Error: Process completed with exit code/i,
      /##\[error\]Process completed with exit code/i,
      /failed with exit code \d+/i
    ],
    specificity: 15,
    severity: 'MEDIUM',
    contribution: 'SUPPORTING',
    defaultRecommendations: [
      'Inspect the full sanitized job log manually for non-standard error output.',
      'Check recent git commit changes that may have triggered the failure.',
      'Reproduce the job commands locally in a clean development environment.'
    ]
  }
];
