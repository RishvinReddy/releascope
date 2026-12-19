import type { AnalysisRule } from '../analyzer.types.js';

export const LINT_RULES: AnalysisRule[] = [
  {
    id: 'LINT_ESLINT_VIOLATIONS',
    category: 'LINT_OR_FORMATTING',
    name: 'ESLint Rule Violations',
    description: 'ESLint detected static code analysis errors or unformatted syntax matching linter rules.',
    patterns: [
      /\d+:\d+\s+error\s+[^\n]+(?:@typescript-eslint\/|eslint\/)/i,
      /\d+ problems? \(\d+ errors?, \d+ warnings?\)/i,
      /ESLint found \d+ errors?/i
    ],
    specificity: 95,
    severity: 'MEDIUM',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect the file paths, line numbers, and rule names reported by ESLint.',
      'Run "npx eslint . --fix" locally to automatically resolve auto-fixable rules.',
      'Review any manually flagged errors and update code to comply with style guidelines.'
    ]
  },
  {
    id: 'LINT_PRETTIER_CHECK',
    category: 'LINT_OR_FORMATTING',
    name: 'Prettier Code Formatting Failure',
    description: 'Prettier detected code formatting discrepancies between source files and styling rules.',
    patterns: [
      /Code style issues found in the above file\(s\)\. Forgot to run Prettier\?/i,
      /Prettier found differences in the following files:/i,
      /Checking formatting\.\.\.[\s\S]*?\[warn\] [^\n]+/i,
      /Code style issues found in \d+ files/i
    ],
    specificity: 95,
    severity: 'LOW',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Run "npx prettier --write ." locally to reformat all files according to .prettierrc configuration.',
      'Commit the reformatted files to satisfy the CI formatting check.'
    ]
  },
  {
    id: 'LINT_PYTHON_FLAKE_BLACK',
    category: 'LINT_OR_FORMATTING',
    name: 'Python Linter / Formatter Violation (Flake8 / Black / Ruff)',
    description: 'A Python code formatting or linting tool reported styling violations.',
    patterns: [
      /[a-zA-Z0-9_.-]+\.py:\d+:\d+: [EFW]\d{3} /i,
      /would reformat [^\n]+\.py/i,
      /ruff check failed/i
    ],
    specificity: 90,
    severity: 'LOW',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Run "black ." or "ruff check --fix ." locally to automatically reformat Python files.',
      'Review any manual PEP8 style violations reported in the log.'
    ]
  },
  {
    id: 'LINT_COMMAND_GENERIC_FAILED',
    category: 'LINT_OR_FORMATTING',
    name: 'Lint Step Failed',
    description: 'The linting script exited with a non-zero code.',
    patterns: [
      /npm run lint.*failed with exit code/i,
      /Process completed with exit code \d+\. \(step: lint\)/i,
      /lint check failed/i
    ],
    specificity: 65,
    severity: 'MEDIUM',
    contribution: 'SUPPORTING',
    defaultRecommendations: [
      'Inspect the linter command output to identify specific rule violations.',
      'Run the project lint command locally to see full diagnostics.'
    ]
  }
];
