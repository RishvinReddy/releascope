import type { AnalysisRule } from '../analyzer.types.js';

export const TEST_RULES: AnalysisRule[] = [
  {
    id: 'TEST_ASSERTION_ERROR',
    category: 'TEST_FAILURE',
    name: 'Test Assertion Failure',
    description: 'A test assertion threw an AssertionError due to a value mismatch between expected and actual results.',
    patterns: [
      /AssertionError(?: \[[^\]]+\])?:/i,
      /expect\(received\)\.to[A-Za-z]+\(expected\)/i,
      /Expected:\s*["']?[^\r\n]+["']?\s+Received:\s*["']?[^\r\n]+["']?/i,
      /assert\.strictEqual\(.*\) failed/i
    ],
    specificity: 95,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect the failing test assertion line and compare expected versus received values.',
      'Reproduce the failing test locally with your test runner (e.g., npm test or vitest).',
      'Review recent code changes to determine whether application behavior changed or the test needs updating.'
    ]
  },
  {
    id: 'TEST_SUMMARY_FAILED',
    category: 'TEST_FAILURE',
    name: 'Test Suite Failures Summary',
    description: 'The test runner completed execution and reported one or more failed test cases or suites.',
    patterns: [
      /Tests:\s*\d+ failed,\s*\d+ (?:passed|total)/i,
      /Test Suites:\s*\d+ failed,\s*\d+ (?:passed|total)/i,
      /FAILED \(failures=\d+\)/i,
      /Tests: \d+ failed/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Review the list of failing test suites in the test output.',
      'Run the specific failing test file locally in isolation to debug the cause.',
      'Check for race conditions or environment assumptions (timezones, locale, file paths).'
    ]
  },
  {
    id: 'TEST_JEST_VITEST_FAIL',
    category: 'TEST_FAILURE',
    name: 'Jest / Vitest Test Failure Indicator',
    description: 'Jest or Vitest marked a test spec or suite as failed.',
    patterns: [
      /FAIL (?:src|test|tests|specs?)\/[^\s]+\.[jt]sx?/i,
      /● [A-Za-z0-9_ -]+ › [A-Za-z0-9_ -]+/i,
      /✕ [A-Za-z0-9_ -]+ \(\d+ ms\)/i,
      /FAIL .* \[\d+ tests? failed\]/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Inspect the specific test block identified in the failure trace.',
      'Review any unhandled promise rejections or mock misconfigurations reported above the test stack.'
    ]
  },
  {
    id: 'TEST_PYTEST_FAILED',
    category: 'TEST_FAILURE',
    name: 'Pytest Test Failure',
    description: 'Pytest executed test cases and reported failures.',
    patterns: [
      /FAILED [^\s]+::[^\s]+/i,
      /=+ \d+ failed(?:, \d+ passed)? in [0-9.]+s =+/i,
      /AssertionError: assert [^\n]+/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Run "pytest -v -k <test_name>" locally to reproduce the failure with verbose output.',
      'Inspect any fixtures or database mocks utilized by the failing test function.'
    ]
  },
  {
    id: 'TEST_GO_TEST_FAIL',
    category: 'TEST_FAILURE',
    name: 'Go Test Failure',
    description: 'The Go test runner reported a failed unit or integration test.',
    patterns: [
      /--- FAIL: [A-Za-z0-9_]+ \([0-9.]+s\)/i,
      /FAIL\s+[a-zA-Z0-9/._-]+\s+[0-9.]+s/i
    ],
    specificity: 90,
    severity: 'HIGH',
    contribution: 'DIRECT',
    defaultRecommendations: [
      'Run "go test -v -run <TestName> ./..." locally.',
      'Inspect log output immediately preceding the "--- FAIL:" line.'
    ]
  },
  {
    id: 'TEST_RUN_GENERIC_FAIL',
    category: 'TEST_FAILURE',
    name: 'Test Step Non-Zero Exit',
    description: 'The workflow step dedicated to testing exited with a failure code.',
    patterns: [
      /npm test.*failed with exit code \d+/i,
      /Process completed with exit code \d+ after running tests/i,
      /Error: Process completed with exit code \d+\. \(step: test\)/i
    ],
    specificity: 60,
    severity: 'MEDIUM',
    contribution: 'SUPPORTING',
    defaultRecommendations: [
      'Inspect the test runner exit code and stdout/stderr output.',
      'Ensure test prerequisites (databases, services) were healthy before the test step executed.'
    ]
  }
];
