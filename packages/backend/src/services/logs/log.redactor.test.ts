import { describe, it, expect } from 'vitest';
import { LogRedactor } from './log.redactor.js';

describe('LogRedactor', () => {
  const redactor = new LogRedactor();

  it('redacts GitHub personal access tokens and Actions tokens', () => {
    // Generate representative fake token patterns
    const fakeGhp = 'ghp_' + 'A'.repeat(36);
    const fakeGhs = 'ghs_' + 'B'.repeat(36);
    const fakePat = 'github_pat_' + '1'.repeat(22) + '_' + '2'.repeat(59);

    const log = `Authenticating with token: ${fakeGhp}\nRunner token: ${fakeGhs}\nFine-grained: ${fakePat}`;
    const result = redactor.redact(log);

    expect(result.sanitizedContent).not.toContain(fakeGhp);
    expect(result.sanitizedContent).not.toContain(fakeGhs);
    expect(result.sanitizedContent).not.toContain(fakePat);
    expect(result.sanitizedContent).toContain('[REDACTED_GITHUB_TOKEN]');
    expect(result.redactionCount).toBe(3);
  });

  it('redacts AWS access keys and secret keys', () => {
    const fakeAkia = 'AKIA' + 'IOSFODNN7EXAMPLE';
    const log = `export AWS_ACCESS_KEY_ID=${fakeAkia}\naws_secret_access_key = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"`;
    const result = redactor.redact(log);

    expect(result.sanitizedContent).not.toContain(fakeAkia);
    expect(result.sanitizedContent).not.toContain('wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY');
    expect(result.sanitizedContent).toContain('[REDACTED_AWS_KEY]');
    expect(result.sanitizedContent).toContain('[REDACTED_AWS_SECRET_KEY]');
    expect(result.redactionCount).toBe(2);
  });

  it('redacts Bearer tokens and Authorization headers', () => {
    const fakeBearer = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.doNotLeakThisSignature';
    const log = `Header: Bearer ${fakeBearer}\nAuthorization: Basic dXNlcjpwYXNzd29yZA==`;
    const result = redactor.redact(log);

    expect(result.sanitizedContent).not.toContain(fakeBearer);
    expect(result.sanitizedContent).not.toContain('dXNlcjpwYXNzd29yZA==');
    expect(result.sanitizedContent).toContain('Bearer [REDACTED_BEARER_TOKEN]');
    expect(result.sanitizedContent).toContain('Authorization: [REDACTED_AUTH_HEADER]');
  });

  it('redacts password and secret assignments', () => {
    const log = 'Connecting with password=SuperSecretPassword123!\nclient_secret : "TopSecretSecret456"';
    const result = redactor.redact(log);

    expect(result.sanitizedContent).not.toContain('SuperSecretPassword123!');
    expect(result.sanitizedContent).not.toContain('TopSecretSecret456');
    expect(result.sanitizedContent).toContain('[REDACTED_PASSWORD]');
  });

  it('redacts database credentials in connection URLs', () => {
    const log = 'DATABASE_URL=postgres://dbuser:super_secret_db_pass@db.internal.net:5432/production';
    const result = redactor.redact(log);

    expect(result.sanitizedContent).not.toContain('super_secret_db_pass');
    expect(result.sanitizedContent).toBe('DATABASE_URL=postgres://dbuser:[REDACTED_DB_PASSWORD]@db.internal.net:5432/production');
  });

  it('redacts full private key blocks', () => {
    const privateKeyBlock = [
      '-----BEGIN RSA PRIVATE KEY-----',
      'MIIEowIBAAKCAQEA0Yv+3m3f8EXAMPLE...',
      'abcdef1234567890abcdef1234567890...',
      '-----END RSA PRIVATE KEY-----'
    ].join('\n');

    const log = `Loading SSH deploy key:\n${privateKeyBlock}\nKey loaded.`;
    const result = redactor.redact(log);

    expect(result.sanitizedContent).not.toContain('MIIEowIBAAKCAQEA0Yv+3m3f8EXAMPLE...');
    expect(result.sanitizedContent).toContain('[REDACTED_PRIVATE_KEY]');
    expect(result.sanitizedContent).toBe('Loading SSH deploy key:\n[REDACTED_PRIVATE_KEY]\nKey loaded.');
  });

  it('redacts common sensitive environment variables', () => {
    const log = 'NPM_TOKEN=npm_abcdef1234567890\nDEPLOY_KEY="secret_key_12345"';
    const result = redactor.redact(log);

    expect(result.sanitizedContent).not.toContain('npm_abcdef1234567890');
    expect(result.sanitizedContent).not.toContain('secret_key_12345');
    expect(result.sanitizedContent).toContain('[REDACTED_SECRET]');
  });

  it('leaves clean logs untouched with zero redaction count', () => {
    const cleanLog = [
      '2026-10-30T12:00:00Z Step 1: Run tests',
      'PASS src/index.test.ts',
      'Tests: 12 passed, 12 total',
      'Done in 2.34s.'
    ].join('\n');

    const result = redactor.redact(cleanLog);
    expect(result.sanitizedContent).toBe(cleanLog);
    expect(result.redactionCount).toBe(0);
    expect(Object.keys(result.redactionsByPattern)).toHaveLength(0);
  });

  it('handles empty text safely', () => {
    const result = redactor.redact('');
    expect(result.sanitizedContent).toBe('');
    expect(result.redactionCount).toBe(0);
  });

  it('redacts multiple different secrets in a single log file', () => {
    const fakeToken = 'ghp_' + 'A'.repeat(36);
    const fakeAkia = 'AKIA' + '1234567890ABCDEF';
    const log = `Step 1: Auth using ${fakeToken}\nStep 2: Upload to S3 using ${fakeAkia}\nStep 3: DB connection postgres://app_user:s3cr3t_p@ss@db:5432/main`;

    const result = redactor.redact(log);
    expect(result.sanitizedContent).not.toContain(fakeToken);
    expect(result.sanitizedContent).not.toContain(fakeAkia);
    expect(result.sanitizedContent).not.toContain('s3cr3t_p@ss');
    expect(result.redactionCount).toBe(3);
    expect(result.redactionsByPattern['GITHUB_TOKEN']).toBe(1);
    expect(result.redactionsByPattern['AWS_ACCESS_KEY']).toBe(1);
    expect(result.redactionsByPattern['DATABASE_URL']).toBe(1);
  });

  it('avoids false positives on natural language mentions of security terms', () => {
    const normalText = 'We noticed that password authentication is deprecated. API keys are managed in dashboard.';
    const result = redactor.redact(normalText);

    expect(result.sanitizedContent).toBe(normalText);
    expect(result.redactionCount).toBe(0);
  });
});
