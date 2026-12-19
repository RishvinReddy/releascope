import type { RedactionResult } from './log.types.js';

interface RedactionRule {
  name: string;
  pattern: RegExp;
  replace: (match: string, ...groups: string[]) => string;
}

export class LogRedactor {
  private readonly rules: RedactionRule[];

  constructor() {
    this.rules = [
      // 1. Private Key Blocks (RSA, DSA, EC, OPENSSH, PGP, etc.)
      {
        name: 'PRIVATE_KEY',
        pattern: /-----BEGIN (?:[A-Z0-9 -]+ )?PRIVATE KEY-----[\s\S]*?-----END (?:[A-Z0-9 -]+ )?PRIVATE KEY-----/g,
        replace: () => '[REDACTED_PRIVATE_KEY]'
      },

      // 2. GitHub Tokens (Personal access tokens, fine-grained PATs, OAuth, Actions tokens)
      {
        name: 'GITHUB_TOKEN',
        pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{36,255}\b/g,
        replace: () => '[REDACTED_GITHUB_TOKEN]'
      },
      {
        name: 'GITHUB_PAT',
        pattern: /\bgithub_pat_[A-Za-z0-9_]{50,150}\b/g,
        replace: () => '[REDACTED_GITHUB_TOKEN]'
      },

      // 3. AWS Key Identifiers (AKIA, ASIA, etc.)
      {
        name: 'AWS_ACCESS_KEY',
        pattern: /\b(?:AKIA|ABIA|ACCA|ASIA)[0-9A-Z]{16}\b/g,
        replace: () => '[REDACTED_AWS_KEY]'
      },

      // 4. AWS Secret Access Key assignment
      {
        name: 'AWS_SECRET_KEY',
        pattern: /(aws_secret_access_key|aws_secret_key)\s*([:=])\s*["']?([A-Za-z0-9/+=]{40})["']?/gi,
        replace: (_match, key, sep) => `${key} ${sep} "[REDACTED_AWS_SECRET_KEY]"`
      },

      // 5. Database Connection URLs with embedded credentials (including empty username like redis://:pass@host)
      {
        name: 'DATABASE_URL',
        pattern: /(postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp|mssql):\/\/([^:\s/]*):([^@\s/]+)@/gi,
        replace: (_match, proto, user) => `${proto}://${user}:[REDACTED_DB_PASSWORD]@`
      },

      // 6. Authorization & Proxy-Authorization Headers
      {
        name: 'AUTH_HEADER',
        pattern: /\b(Authorization|Proxy-Authorization)\s*:\s*(?:Basic|Token)\s+([A-Za-z0-9._~+/-]{10,})/gi,
        replace: (_match, header) => `${header}: [REDACTED_AUTH_HEADER]`
      },

      // 7. Bearer Tokens
      {
        name: 'BEARER_TOKEN',
        pattern: /\bBearer\s+([A-Za-z0-9._~+/-]{12,})/gi,
        replace: () => 'Bearer [REDACTED_BEARER_TOKEN]'
      },

      // 8. Explicit Password & Secret Assignments
      {
        name: 'PASSWORD_ASSIGNMENT',
        pattern: /\b(password|passwd|pwd|client_secret|api_secret)\s*([:=])\s*["']?([^\s"'\r\n]{5,})["']?/gi,
        replace: (_match, key, sep) => `${key} ${sep} "[REDACTED_PASSWORD]"`
      },

      // 9. Generic API Key & Access Token Assignments
      {
        name: 'API_KEY_ASSIGNMENT',
        pattern: /\b(api[_-]?key|access[_-]?token|auth[_-]?token|secret[_-]?key)\s*([:=])\s*["']?([A-Za-z0-9_-]{16,})["']?/gi,
        replace: (_match, key, sep) => `${key} ${sep} "[REDACTED_API_KEY]"`
      },

      // 10. Common Sensitive Environment Variables
      {
        name: 'SECRET_ENV_VAR',
        pattern: /\b(NPM_TOKEN|DEPLOY_KEY|SLACK_TOKEN|DOCKER_PASSWORD|STRIPE_KEY|SENDGRID_API_KEY)\s*([:=])\s*["']?([^\s"'\r\n]{6,})["']?/gi,
        replace: (_match, key, sep) => `${key} ${sep} "[REDACTED_SECRET]"`
      }
    ];
  }

  /**
   * Apply all registered redaction rules to input text.
   * Modifies sensitive patterns in-place with redaction placeholders.
   */
  public redact(rawText: string): RedactionResult {
    if (!rawText) {
      return {
        sanitizedContent: '',
        redactionCount: 0,
        redactionsByPattern: {}
      };
    }

    let sanitized = rawText;
    let totalCount = 0;
    const redactionsByPattern: Record<string, number> = {};

    for (const rule of this.rules) {
      // Find matches count
      const matches = sanitized.match(rule.pattern);
      if (matches && matches.length > 0) {
        const count = matches.length;
        totalCount += count;
        redactionsByPattern[rule.name] = (redactionsByPattern[rule.name] || 0) + count;
        sanitized = sanitized.replace(rule.pattern, rule.replace);
      }
    }

    return {
      sanitizedContent: sanitized,
      redactionCount: totalCount,
      redactionsByPattern
    };
  }
}

export const logRedactor = new LogRedactor();
