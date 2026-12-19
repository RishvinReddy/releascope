import { FAILURE_CATEGORY_LABELS, type FailureCategory } from '@deploypulse/shared';

export const ANALYZER_CONSTANTS = {
  // Engine version reported in analysis results
  VERSION: '1.0.0',

  // Maximum number of evidence snippets returned in diagnostic output
  MAX_EVIDENCE_COUNT: 10,

  // Maximum length of individual evidence line before truncation indicator
  MAX_EVIDENCE_LINE_LENGTH: 500,

  // Scoring thresholds
  HIGH_MATCH_SCORE_THRESHOLD: 75,
  MEDIUM_MATCH_SCORE_THRESHOLD: 40,
  HIGH_SPECIFICITY_MINIMUM: 75,
  MEDIUM_SPECIFICITY_MINIMUM: 45,

  // Relative margin threshold below which two competing categories are deemed ambiguous (20% margin)
  AMBIGUITY_MARGIN_THRESHOLD: 0.20,

  // Score contribution damping factor for duplicate rule matches within the same category
  REPEATED_MATCH_WEIGHT: 0.25,

  // Display names for the 10 failure categories
  CATEGORY_LABELS: FAILURE_CATEGORY_LABELS,

  // Canonical list of all 10 supported failure categories
  ALL_CATEGORIES: [
    'DEPENDENCY_ERROR',
    'TEST_FAILURE',
    'BUILD_OR_COMPILATION',
    'LINT_OR_FORMATTING',
    'DOCKER_BUILD',
    'MISSING_CONFIGURATION',
    'PERMISSION_OR_AUTH',
    'NETWORK_OR_TIMEOUT',
    'RESOURCE_LIMIT',
    'UNKNOWN'
  ] as const satisfies readonly FailureCategory[]
} as const;
