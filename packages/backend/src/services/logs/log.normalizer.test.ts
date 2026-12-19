import { describe, it, expect } from 'vitest';
import { LogNormalizer } from './log.normalizer.js';

describe('LogNormalizer', () => {
  const normalizer = new LogNormalizer();

  it('strips ANSI color and cursor control sequences', () => {
    const raw = '\u001b[31mError:\u001b[39m \u001b[1mProcess failed\u001b[22m\n\u001b[2K\u001b[1GRunning test';
    const result = normalizer.normalize(raw);

    expect(result.content).toBe('Error: Process failed\nRunning test');
    expect(result.linesCount).toBe(2);
  });

  it('normalizes CRLF and CR to LF line endings', () => {
    const raw = 'Line 1\r\nLine 2\rLine 3\nLine 4';
    const result = normalizer.normalize(raw);

    expect(result.content).toBe('Line 1\nLine 2\nLine 3\nLine 4');
    expect(result.linesCount).toBe(4);
  });

  it('collapses excessive consecutive blank lines to at most two', () => {
    const raw = 'Start\n\n\n\n\nEnd';
    const result = normalizer.normalize(raw);

    expect(result.content).toBe('Start\n\nEnd');
    expect(result.linesCount).toBe(3);
  });

  it('removes non-printable control characters while preserving tabs and newlines', () => {
    const raw = 'Col1\tCol2\x00\x07\x1B\x08Value\nNextLine';
    const result = normalizer.normalize(raw);

    expect(result.content).toBe('Col1\tCol2Value\nNextLine');
  });

  it('strictly preserves stack traces, file paths, and line indices', () => {
    const stackTrace = [
      'Error: Cannot find module ./app.js',
      '    at Function.Module._resolveFilename (node:internal/modules/cjs/loader:1077:15)',
      '    at Function.Module._load (node:internal/modules/cjs/loader:922:27)',
      '    at Module.require (node:internal/modules/cjs/loader:1143:19)',
      '    at require (node:internal/modules/cjs/helpers:110:18)',
      '    at Object.<anonymous> (/workspace/src/index.ts:14:1)'
    ].join('\n');

    const result = normalizer.normalize(stackTrace);
    expect(result.content).toBe(stackTrace);
    expect(result.linesCount).toBe(6);
  });

  it('strictly preserves GitHub Actions ISO timestamps', () => {
    const raw = '2026-10-30T12:00:00.1234567Z ##[error]Process completed with exit code 1.';
    const result = normalizer.normalize(raw);

    expect(result.content).toBe(raw);
  });

  it('handles empty input string gracefully', () => {
    const result = normalizer.normalize('');
    expect(result.content).toBe('');
    expect(result.linesCount).toBe(0);
  });
});
