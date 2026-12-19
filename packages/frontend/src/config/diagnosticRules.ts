export interface DiagnosticRuleCategory {
  id: string;
  title: string;
  desc: string;
  rules: string[];
}

/**
 * 47 deterministic CI/CD failure diagnostic rules grouped into 10 categories.
 */
export const DIAGNOSTIC_RULE_CATEGORIES: DiagnosticRuleCategory[] = [
  {
    id: 'DEP',
    title: '1. Dependency Errors (6 rules)',
    desc: 'Package resolution conflicts, missing lockfiles, peer mismatches (npm, pnpm, yarn, pip).',
    rules: [
      'DEP-001: Missing npm lockfile',
      'DEP-002: Peer dependency conflict (ERESOLVE)',
      'DEP-003: Yarn integrity mismatch',
      'DEP-004: Python pip wheels build failure',
      'DEP-005: pnpm store pruned / lock out of sync',
      'DEP-006: Private registry auth missing'
    ]
  },
  {
    id: 'TST',
    title: '2. Test Failures (5 rules)',
    desc: 'Assertion errors, failed vitest, jest, pytest, and unit test suites.',
    rules: [
      'TST-001: Vitest / Jest assertion failed',
      'TST-002: Pytest exit non-zero',
      'TST-003: Playwright / Cypress browser timeout',
      'TST-004: Go test panic or failure',
      'TST-005: Unhandled rejection in test runner'
    ]
  },
  {
    id: 'BLD',
    title: '3. Build & Compilation (6 rules)',
    desc: 'TypeScript TS diagnostic codes, syntax errors, Webpack/Vite bundle failures.',
    rules: [
      'BLD-001: TypeScript compiler error (TSXXXX)',
      'BLD-002: Vite / Rollup build resolution failure',
      'BLD-003: Babel / SWC transpile error',
      'BLD-004: Rust cargo build panic',
      'BLD-005: C/C++ native addon compilation error',
      'BLD-006: Next.js SSG / prerender crash'
    ]
  },
  {
    id: 'LNT',
    title: '4. Lint & Formatting (4 rules)',
    desc: 'ESLint errors, Prettier discrepancies, static analysis rule violations.',
    rules: [
      'LNT-001: ESLint max warnings exceeded',
      'LNT-002: Prettier formatting discrepancy',
      'LNT-003: Flake8 / Ruff lint violation',
      'LNT-004: ShellCheck bash script warning'
    ]
  },
  {
    id: 'DCK',
    title: '5. Docker Build Failures (4 rules)',
    desc: 'COPY failed, invalid base image, command exit code non-zero, layer caching.',
    rules: [
      'DCK-001: Dockerfile command returned non-zero code',
      'DCK-002: COPY / ADD file not found in build context',
      'DCK-003: Base image pull timeout / rate limit',
      'DCK-004: Docker daemon socket connection error'
    ]
  },
  {
    id: 'CFG',
    title: '6. Configuration Errors (4 rules)',
    desc: 'Missing environment variables, missing secrets, invalid yaml configuration.',
    rules: [
      'CFG-001: Missing required environment variable',
      'CFG-002: GitHub secret token not set',
      'CFG-003: Invalid workflow YAML indentation',
      'CFG-004: Matrix configuration evaluation error'
    ]
  },
  {
    id: 'PRM',
    title: '7. Permission & Auth (4 rules)',
    desc: '403 Forbidden, resource not accessible by integration, insufficient token scope.',
    rules: [
      'PRM-001: GitHub Actions token missing write scope',
      'PRM-002: 403 Forbidden from container registry',
      'PRM-003: SSH deploy key unrecognized',
      'PRM-004: Cloud IAM authorization rejected'
    ]
  },
  {
    id: 'NET',
    title: '8. Network & Timeouts (5 rules)',
    desc: 'ETIMEDOUT, connection reset, socket hang up, upstream registry unavailability.',
    rules: [
      'NET-001: ETIMEDOUT contacting external service',
      'NET-002: DNS resolution failed (getaddrinfo)',
      'NET-003: npm / PyPI registry 502/503 outage',
      'NET-004: Git clone TLS handshake timeout',
      'NET-005: Runner step timeout exceeded'
    ]
  },
  {
    id: 'RES',
    title: '9. Resource Limits (4 rules)',
    desc: 'Process OOM (Out of Memory), runner memory exhaustion, disk full (ENOSPC).',
    rules: [
      'RES-001: Node.js JavaScript heap out of memory',
      'RES-002: Linux kernel OOM killer (exit 137)',
      'RES-003: No space left on device (ENOSPC)',
      'RES-004: CPU starvation / deadlock'
    ]
  },
  {
    id: 'UNK',
    title: '10. Unknown Fallback (5 rules)',
    desc: 'Deterministic fallback classification when no specific high-confidence rule matched.',
    rules: [
      'UNK-001: Generic non-zero exit code fallback',
      'UNK-002: Step cancelled by runner',
      'UNK-003: Runner stopped unexpectedly',
      'UNK-004: Workflow aborted by user',
      'UNK-005: Unrecognized stderr log sequence'
    ]
  }
];
