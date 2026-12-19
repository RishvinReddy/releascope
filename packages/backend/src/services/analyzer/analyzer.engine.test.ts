import { describe, it, expect } from 'vitest';
import { AnalyzerEngine } from './analyzer.engine.js';
import type { ProcessedJobLog } from './analyzer.types.js';

describe('AnalyzerEngine — 10 Category Diagnostics', () => {
  const engine = new AnalyzerEngine();

  const createMockProcessedLog = (content: string, jobName = 'build-and-test'): ProcessedJobLog => {
    return {
      repoOwner: 'octocat',
      repoName: 'hello-world',
      runId: 1001,
      jobId: 2002,
      jobName,
      conclusion: 'failure',
      sanitizedContent: content,
      linesCount: content.split('\n').length,
      processedSizeBytes: Buffer.byteLength(content, 'utf8'),
      originalSizeBytes: Buffer.byteLength(content, 'utf8'),
      isTruncated: false,
      redactionCount: 0,
      redactionsByPattern: {},
      processedAt: new Date().toISOString()
    };
  };

  // 1. Dependency Error (Strong & Weak)
  describe('Category 1: Dependency Error', () => {
    it('classifies strong ERESOLVE peer dependency conflicts with HIGH match strength', () => {
      const log = [
        'npm ERR! code ERESOLVE',
        'npm ERR! ERESOLVE unable to resolve dependency tree',
        'npm ERR! Found: react@18.2.0',
        'npm ERR! Could not resolve dependency: peer react@"^17.0.0" from legacy-component@1.0.0'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));

      expect(result.failureCategory).toBe('DEPENDENCY_ERROR');
      expect(result.categoryDisplayName).toBe('Dependency');
      expect(result.matchStrength).toBe('HIGH');
      expect(result.evidence.length).toBeGreaterThanOrEqual(1);
      expect(result.recommendations.some(r => r.includes('package.json') || r.includes('dependency'))).toBe(true);
      expect(result.summary).toContain('Dependency');
    });

    it('classifies module not found errors as Dependency', () => {
      const log = [
        'Error: Cannot find module "express"',
        'Require stack:',
        '- /home/runner/work/app/index.js'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));
      expect(result.failureCategory).toBe('DEPENDENCY_ERROR');
      expect(result.matchStrength).toBe('HIGH');
    });

    it('classifies weak dependency install failure with MEDIUM match strength', () => {
      const log = [
        'npm ERR! code 1 path /workspace/node_modules/sharp',
        'npm ERR! A complete log of this run can be found in: /home/runner/.npm/_logs/npm-debug.log'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));
      expect(result.failureCategory).toBe('DEPENDENCY_ERROR');
      expect(result.matchStrength).toBe('MEDIUM');
    });
  });

  // 2. Test Failure
  describe('Category 2: Test Failure', () => {
    it('classifies Jest / Vitest assertion failures with HIGH match strength', () => {
      const log = [
        'FAIL src/auth/login.test.ts',
        '  ● Login Flow › should authenticate valid user',
        '    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:',
        '    Expected: 200',
        '    Received: 401',
        'Tests: 1 failed, 12 passed, 13 total'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log, 'unit-tests'));

      expect(result.failureCategory).toBe('TEST_FAILURE');
      expect(result.categoryDisplayName).toBe('Test');
      expect(result.matchStrength).toBe('HIGH');
      expect(result.evidence.some(e => e.content.includes('AssertionError'))).toBe(true);
      expect(result.recommendations.some(r => r.includes('assertion') || r.includes('test'))).toBe(true);
    });

    it('classifies Pytest test failures', () => {
      const log = [
        'rootdir: /workspace',
        'FAILED tests/test_api.py::test_create_user - AssertionError: assert 404 == 200',
        '=== 1 failed, 5 passed in 0.42s ==='
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));
      expect(result.failureCategory).toBe('TEST_FAILURE');
      expect(result.matchStrength).toBe('HIGH');
    });
  });

  // 3. Build / Compilation Error
  describe('Category 3: Build or Compilation Error', () => {
    it('classifies TypeScript compiler diagnostics with HIGH match strength', () => {
      const log = [
        'packages/backend/src/index.ts:24:10 - error TS2322: Type "string" is not assignable to type "number".',
        'Found 1 error in packages/backend/src/index.ts:24'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));

      expect(result.failureCategory).toBe('BUILD_OR_COMPILATION');
      expect(result.categoryDisplayName).toBe('Build/Compilation');
      expect(result.matchStrength).toBe('HIGH');
      expect(result.evidence[0].content).toContain('error TS2322');
      expect(result.recommendations.some(r => r.includes('compiler') || r.includes('tsc'))).toBe(true);
    });

    it('classifies syntax parse errors as Build / Compilation', () => {
      const log = [
        'SyntaxError: Unexpected token "{" at line 14',
        'Failed to compile.'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));
      expect(result.failureCategory).toBe('BUILD_OR_COMPILATION');
      expect(result.matchStrength).toBe('HIGH');
    });
  });

  // 4. Lint / Formatting Error
  describe('Category 4: Lint or Formatting Error', () => {
    it('classifies ESLint rule violations', () => {
      const log = [
        'packages/frontend/src/App.tsx',
        '  14:5  error  "useState" is defined but never used  @typescript-eslint/no-unused-vars',
        '1 problem (1 error, 0 warnings)'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log, 'lint'));

      expect(result.failureCategory).toBe('LINT_OR_FORMATTING');
      expect(result.categoryDisplayName).toBe('Lint/Formatting');
      expect(result.matchStrength).toBe('HIGH');
      expect(result.recommendations.some(r => r.includes('eslint') || r.includes('lint'))).toBe(true);
    });

    it('classifies Prettier formatting discrepancies', () => {
      const log = [
        'Checking formatting...',
        'src/utils.ts',
        'Code style issues found in the above file(s). Forgot to run Prettier?'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));
      expect(result.failureCategory).toBe('LINT_OR_FORMATTING');
      expect(result.matchStrength).toBe('HIGH');
    });
  });

  // 5. Docker Build Error
  describe('Category 5: Docker Build Error', () => {
    it('classifies Docker COPY failure when files are missing from build context', () => {
      const log = [
        'Step 4/10 : COPY package.json package-lock.json ./',
        'COPY failed: stat package-lock.json: no such file or directory'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log, 'docker-build'));

      expect(result.failureCategory).toBe('DOCKER_BUILD');
      expect(result.categoryDisplayName).toBe('Docker Build');
      expect(result.matchStrength).toBe('HIGH');
      expect(result.evidence.some(e => e.content.includes('COPY failed'))).toBe(true);
    });

    it('classifies Docker daemon connection refusal', () => {
      const log = [
        'Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));
      expect(result.failureCategory).toBe('DOCKER_BUILD');
      expect(result.matchStrength).toBe('HIGH');
    });
  });

  // 6. Missing Configuration Error
  describe('Category 6: Missing Configuration Error', () => {
    it('classifies undefined environment variables', () => {
      const log = [
        'Error: Environment variable DATABASE_URL is not defined in current environment.',
        'at loadConfig (/app/dist/config.js:12:15)'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));

      expect(result.failureCategory).toBe('MISSING_CONFIGURATION');
      expect(result.categoryDisplayName).toBe('Missing Configuration');
      expect(result.matchStrength).toBe('HIGH');
      expect(result.recommendations.some(r => r.includes('environment variable') || r.includes('secret'))).toBe(true);
    });

    it('classifies missing configuration file errors', () => {
      const log = [
        'Configuration file "config.production.json" not found on disk.'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));
      expect(result.failureCategory).toBe('MISSING_CONFIGURATION');
      expect(result.matchStrength).toBe('HIGH');
    });
  });

  // 7. Permission / Authorization Error
  describe('Category 7: Permission or Authorization Error', () => {
    it('classifies EACCES permission denied errors', () => {
      const log = [
        'bash: ./scripts/deploy.sh: Permission denied',
        'EACCES: permission denied, open /var/run/app.pid'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));

      expect(result.failureCategory).toBe('PERMISSION_OR_AUTH');
      expect(result.categoryDisplayName).toBe('Permission/Authorization');
      expect(result.matchStrength).toBe('HIGH');
      expect(result.recommendations.some(r => r.includes('permissions') || r.includes('chmod'))).toBe(true);
    });

    it('classifies GitHub Actions token permission scope denials', () => {
      const log = [
        'remote: Permission to octocat/repo denied to github-actions[bot].',
        'fatal: unable to access "https://github.com/octocat/repo": The requested URL returned error: 403'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));
      expect(result.failureCategory).toBe('PERMISSION_OR_AUTH');
      expect(result.matchStrength).toBe('HIGH');
    });
  });

  // 8. Network / Timeout Error
  describe('Category 8: Network or Timeout Error', () => {
    it('classifies connect ETIMEDOUT network failure', () => {
      const log = [
        'FetchError: request to https://registry.npmjs.org/express failed, reason: connect ETIMEDOUT 104.16.16.35:443'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));

      expect(result.failureCategory).toBe('NETWORK_OR_TIMEOUT');
      expect(result.categoryDisplayName).toBe('Network/Timeout');
      expect(result.matchStrength).toBe('HIGH');
      expect(result.evidence[0].content).toContain('ETIMEDOUT');
    });

    it('classifies DNS resolution failures', () => {
      const log = [
        'Error: getaddrinfo ENOTFOUND api.service.internal'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));
      expect(result.failureCategory).toBe('NETWORK_OR_TIMEOUT');
      expect(result.matchStrength).toBe('HIGH');
    });
  });

  // 9. Resource Limit Error
  describe('Category 9: Resource Limit Error', () => {
    it('classifies Node.js JavaScript heap out of memory', () => {
      const log = [
        '<--- Last few GCs --->',
        '[1234:0x5678] 45000 ms: Mark-sweep 2040.5 (2055.2) -> 2038.1 (2056.2) MB',
        'FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));

      expect(result.failureCategory).toBe('RESOURCE_LIMIT');
      expect(result.categoryDisplayName).toBe('Resource Limits');
      expect(result.matchStrength).toBe('HIGH');
      expect(result.severity).toBe('CRITICAL');
      expect(result.recommendations.some(r => r.includes('max-old-space-size') || r.includes('memory'))).toBe(true);
    });

    it('classifies Linux OOM killer SIGKILL', () => {
      const log = [
        'Killed npm run build',
        'process killed by signal: SIGKILL'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));
      expect(result.failureCategory).toBe('RESOURCE_LIMIT');
      expect(result.severity).toBe('CRITICAL');
    });
  });

  // 10. Unknown Category (Fallback)
  describe('Category 10: Unknown Category Fallback', () => {
    it('returns UNKNOWN with LOW match strength on clean or non-informative logs', () => {
      const log = [
        'Starting workflow step',
        'Executing custom bash script',
        'Process completed with exit code 1'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));

      expect(result.failureCategory).toBe('UNKNOWN');
      expect(result.categoryDisplayName).toBe('Unknown');
      expect(result.matchStrength).toBe('LOW');
      expect(result.summary).toContain('Unknown');
      expect(result.summary).toContain('Manual log inspection is recommended');
    });

    it('returns UNKNOWN on empty log input', () => {
      const result = engine.analyzeJobLog(createMockProcessedLog(''));
      expect(result.failureCategory).toBe('UNKNOWN');
      expect(result.matchStrength).toBe('LOW');
      expect(result.evidence).toHaveLength(0);
    });
  });

  // Competing categories and ambiguity resolution
  describe('Ambiguity and Competing Categories', () => {
    it('correctly distinguishes high-specificity Build error over low-specificity generic Dependency message', () => {
      const log = [
        'npm ERR! A complete log of this run can be found in: /home/runner/debug.log',
        'packages/backend/src/app.ts:45:12 - error TS2322: Type "boolean" is not assignable to type "string".'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));

      // TS2322 has specificity 95, npm ERR generic has 70. Build must win cleanly!
      expect(result.failureCategory).toBe('BUILD_OR_COMPILATION');
      expect(result.evidence[0].content).toContain('TS2322');
    });

    it('identifies ambiguity and reports competing category when scores are within margin', () => {
      // Both an assertion failure (Test) and Dockerfile parse error (Docker) with similar high specificity
      const log = [
        'Dockerfile parse error: unknown instruction: FOOBAR',
        'AssertionError: expected true to be false'
      ].join('\n');

      const result = engine.analyzeJobLog(createMockProcessedLog(log));

      // Must acknowledge the ambiguity in the summary and reduce match strength
      expect(result.matchStrength).toBe('MEDIUM');
      expect(result.summary).toContain('Competing diagnostic signals');
    });
  });
});
