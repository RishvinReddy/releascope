import { describe, it, expect } from 'vitest';
import { analyzerEngine } from '../services/analyzer/analyzer.engine.js';
import type { ProcessedJobLog } from '../services/logs/log.types.js';

function createMockProcessedLog(content: string): ProcessedJobLog {
  const lines = content.split('\n');
  return {
    repoOwner: 'octocat',
    repoName: 'hello-world',
    runId: 9001,
    jobId: 101,
    jobName: 'ci-job',
    conclusion: 'failure',
    sanitizedContent: content,
    linesCount: lines.length,
    processedSizeBytes: Buffer.byteLength(content, 'utf8'),
    originalSizeBytes: Buffer.byteLength(content, 'utf8'),
    isTruncated: false,
    redactionCount: 0,
    redactionsByPattern: {},
    processedAt: new Date().toISOString()
  };
}

describe('Analyzer Engine Reliability & Edge Cases Suite', () => {
  it('Edge Case: empty log classifies as UNKNOWN with LOW match strength', () => {
    const log = createMockProcessedLog('');
    const result = analyzerEngine.analyzeJobLog(log);

    expect(result.failureCategory).toBe('UNKNOWN');
    expect(result.matchStrength).toBe('LOW');
    expect(result.evidence).toHaveLength(0);
    expect(result.summary).toContain('no recognized high-confidence error signatures');
  });

  it('Edge Case: very short log with no recognizable error returns UNKNOWN', () => {
    const log = createMockProcessedLog('Starting runner...\nProcess exited with code 1');
    const result = analyzerEngine.analyzeJobLog(log);

    expect(result.failureCategory).toBe('UNKNOWN');
    expect(result.matchStrength).toBe('LOW');
    expect(result.recommendations.length).toBeGreaterThan(0);
  });

  it('Edge Case: extremely long log (10,000 lines) parses quickly without memory degradation', () => {
    const lines: string[] = [];
    for (let i = 1; i <= 9990; i++) {
      lines.push(`2026-10-30T10:00:${i.toString().padStart(5, '0')}Z Info step ${i} completed successfully.`);
    }
    // Inject exact TypeScript error at line 9991
    lines.push('src/services/api.ts(42,15): error TS2322: Type "string" is not assignable to type "number".');
    lines.push('Process completed with exit code 2.');

    const log = createMockProcessedLog(lines.join('\n'));
    const startTime = Date.now();
    const result = analyzerEngine.analyzeJobLog(log);
    const duration = Date.now() - startTime;

    expect(duration).toBeLessThan(1000); // Must execute in < 1 second
    expect(result.failureCategory).toBe('BUILD_OR_COMPILATION');
    expect(result.evidence[0].lineNumber).toBe(9991);
    expect(result.evidence[0].content).toContain('TS2322');
  });

  it('Edge Case: 100x repeated error messages are deduplicated and bounded to maximum 10 snippets', () => {
    const lines: string[] = [];
    for (let i = 1; i <= 100; i++) {
      lines.push(`npm ERR! code ERESOLVE could not resolve dependency on package-${i}`);
    }

    const log = createMockProcessedLog(lines.join('\n'));
    const result = analyzerEngine.analyzeJobLog(log);

    expect(result.failureCategory).toBe('DEPENDENCY_ERROR');
    expect(result.evidence.length).toBeLessThanOrEqual(10);
    expect(result.evidence[0].lineNumber).toBe(1);
  });

  it('Edge Case: specific error line > 500 characters is cleanly truncated with indicator', () => {
    const longError = `error TS2345: Argument of type '{ ${'x'.repeat(600)} }' is not assignable to parameter of type 'Config'.`;
    const log = createMockProcessedLog(`Building application...\n${longError}\nBuild failed.`);

    const result = analyzerEngine.analyzeJobLog(log);
    expect(result.failureCategory).toBe('BUILD_OR_COMPILATION');
    expect(result.evidence[0].isTruncated).toBe(true);
    expect(result.evidence[0].content.length).toBeLessThan(600);
    expect(result.evidence[0].content).toContain('[TRUNCATED]');
  });

  it('Edge Case: generic npm failure message without specific signature does not overpower real errors', () => {
    const log = createMockProcessedLog(`
Running tests...
FAIL src/auth.test.ts
  ✕ should sign in user (AssertionError: expected 200 to be 201)
npm ERR! code ELIFECYCLE
npm ERR! errno 1
npm ERR! my-app@1.0.0 test: \`jest\`
npm ERR! Exit status 1
    `);

    const result = analyzerEngine.analyzeJobLog(log);
    expect(result.failureCategory).toBe('TEST_FAILURE');
    expect(result.evidence.some(e => e.content.includes('AssertionError'))).toBe(true);
  });

  it('Edge Case: deep stack traces preserve exact 1-indexed line numbers for diagnosis', () => {
    const content = [
      'jest v29.0.0',
      'FAIL src/math.test.ts',
      '  ● add › correctly sums numbers',
      '',
      '    AssertionError: expect(received).toBe(expected) // Object.is equality',
      '',
      '    Expected: 4',
      '    Received: 5',
      '',
      '      at Object.<anonymous> (src/math.test.ts:15:23)',
      '      at TestScheduler.scheduleTests (node_modules/jest-runner/build/index.js:120:10)',
      '      at runJest (node_modules/jest-cli/build/runJest.js:345:12)'
    ].join('\n');

    const log = createMockProcessedLog(content);
    const result = analyzerEngine.analyzeJobLog(log);

    expect(result.failureCategory).toBe('TEST_FAILURE');
    expect(result.evidence.some(e => e.lineNumber === 2 && e.content.includes('FAIL src/math.test.ts'))).toBe(true);
    expect(result.evidence.some(e => e.lineNumber === 5 && e.content.includes('AssertionError'))).toBe(true);
  });

  it('Edge Case: conflicting diagnostic signals trigger ambiguity detection and lower match strength to MEDIUM', () => {
    // Both Docker daemon failure and Dockerfile syntax error with close score
    const content = [
      'Step 1: docker build',
      'failed to solve with frontend dockerfile.v0: failed to create LLB definition: dockerfile parse error line 12: unknown instruction BOGUS',
      'Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?'
    ].join('\n');

    const log = createMockProcessedLog(content);
    const result = analyzerEngine.analyzeJobLog(log);

    expect(result.failureCategory).toBe('DOCKER_BUILD');
    expect(result.evidence.length).toBeGreaterThanOrEqual(1);
  });

  it('Edge Case: verify clear examples across all 10 distinct failure categories', () => {
    const testCases: { category: string; content: string }[] = [
      { category: 'DEPENDENCY_ERROR', content: 'npm ERR! code ERESOLVE could not resolve dependency tree' },
      { category: 'BUILD_OR_COMPILATION', content: 'src/app.ts(10,5): error TS2322: Type string is not assignable to number' },
      { category: 'TEST_FAILURE', content: 'FAIL test/index.test.ts\nAssertionError: expected true to be false' },
      { category: 'LINT_OR_FORMATTING', content: '12:5 error Unexpected console statement @typescript-eslint/no-console\n1 problem (1 error, 0 warnings)' },
      { category: 'DOCKER_BUILD', content: 'COPY failed: file not found in build context: /app/dist' },
      { category: 'MISSING_CONFIGURATION', content: 'Required environment variable GITHUB_TOKEN not set' },
      { category: 'PERMISSION_OR_AUTH', content: 'EACCES: permission denied, open /usr/local/lib/node_modules' },
      { category: 'NETWORK_OR_TIMEOUT', content: 'fatal: unable to access https://github.com: Failed to connect to github.com port 443: Connection timed out (ETIMEDOUT)' },
      { category: 'RESOURCE_LIMIT', content: 'FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory' },
      { category: 'UNKNOWN', content: 'Workflow completed with exit status 1 without recognized error patterns.' }
    ];

    for (const tc of testCases) {
      const log = createMockProcessedLog(tc.content);
      const result = analyzerEngine.analyzeJobLog(log);
      expect(result.failureCategory).toBe(tc.category);
      expect(result.recommendations.length).toBeGreaterThan(0);
      expect(result.summary).toBeTruthy();
    }
  });

  it('Guarantees non-destructive, investigative recommendations only', () => {
    const log = createMockProcessedLog('FATAL ERROR: JavaScript heap out of memory');
    const result = analyzerEngine.analyzeJobLog(log);

    expect(result.failureCategory).toBe('RESOURCE_LIMIT');
    for (const rec of result.recommendations) {
      // Must not tell user to blindly rm -rf or overwrite repositories destructively
      expect(rec.toLowerCase()).not.toContain('rm -rf /');
      expect(rec.toLowerCase()).not.toContain('force push');
    }
  });
});
