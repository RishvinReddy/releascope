import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { getDatabase } from '../../database/database.js';
import { config } from '../../config.js';
import { AppError } from '../../middleware/errorHandler.js';

export type StoredTokenType = 'fine-grained' | 'classic' | 'oauth' | 'unknown';
export type StoredTokenStatus = 'VALID' | 'INVALID' | 'RATE_LIMITED' | 'UNVERIFIED';

export interface GitHubTokenSummary {
  id: string;
  label: string;
  tokenType: StoredTokenType;
  maskedPreview: string;
  githubLogin: string | null;
  scopes: string[];
  rateLimitRemaining: number | null;
  rateLimitLimit: number | null;
  rateLimitReset: number | null;
  isActive: boolean;
  isMultiEnabled: boolean;
  status: StoredTokenStatus;
  lastError: string | null;
  lastUsedAt: string | null;
  lastVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface GitHubTokenRow {
  id: string;
  label: string;
  token_type: string;
  masked_preview: string;
  encrypted_token: string;
  github_login: string | null;
  scopes_json: string;
  rate_limit_remaining: number | null;
  rate_limit_limit: number | null;
  rate_limit_reset: number | null;
  is_active: number;
  is_multi_enabled: number;
  status: string;
  last_error: string | null;
  last_used_at: string | null;
  last_verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PoolTokenEntry {
  id: string;
  label: string;
  token: string;
  githubLogin: string | null;
  rateLimitRemaining: number | null;
}

interface LiveVerificationResult {
  valid: boolean;
  status: StoredTokenStatus;
  githubLogin: string | null;
  scopes: string[];
  rateLimitRemaining: number | null;
  rateLimitLimit: number | null;
  rateLimitReset: number | null;
  error: string | null;
}

export function detectTokenType(token: string): StoredTokenType {
  const t = token.trim();
  if (t.startsWith('github_pat_')) return 'fine-grained';
  if (t.startsWith('ghp_')) return 'classic';
  if (t.startsWith('gho_') || t.startsWith('ghu_')) return 'oauth';
  return 'unknown';
}

export function maskTokenPreview(token: string): string {
  const t = token.trim();
  if (t.length <= 10) return '••••••••';
  const prefixLen = t.startsWith('github_pat_') ? 11 : Math.min(4, t.length - 4);
  return `${t.slice(0, prefixLen)}...${t.slice(-4)}`;
}

export class GitHubTokenVaultService {
  private ephemeralKey: Buffer | null = null;

  constructor(private readonly dbOverride?: Database.Database) {}

  private getDb(): Database.Database | null {
    if (this.dbOverride) return this.dbOverride;
    try {
      return getDatabase();
    } catch {
      return null;
    }
  }

  private getEncryptionKey(): Buffer {
    const envSecret = process.env.RELEASCOPE_TOKEN_KEY?.trim();
    if (envSecret) {
      return createHash('sha256').update(envSecret).digest();
    }

    if (this.dbOverride || config.databasePath === ':memory:') {
      if (!this.ephemeralKey) {
        this.ephemeralKey = randomBytes(32);
      }
      return this.ephemeralKey;
    }

    const keyPath = path.join(path.dirname(config.databasePath), '.token-vault.key');
    try {
      if (fs.existsSync(keyPath)) {
        const hex = fs.readFileSync(keyPath, 'utf8').trim();
        if (hex.length === 64) {
          return Buffer.from(hex, 'hex');
        }
      }
      fs.mkdirSync(path.dirname(keyPath), { recursive: true });
      const generated = randomBytes(32);
      fs.writeFileSync(keyPath, generated.toString('hex'), { mode: 0o600 });
      return generated;
    } catch {
      if (!this.ephemeralKey) {
        this.ephemeralKey = randomBytes(32);
      }
      return this.ephemeralKey;
    }
  }

  private encrypt(plaintext: string): string {
    const key = this.getEncryptionKey();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
  }

  private decrypt(payload: string): string | null {
    try {
      const [ivB64, tagB64, dataB64] = payload.split(':');
      if (!ivB64 || !tagB64 || !dataB64) return null;
      const key = this.getEncryptionKey();
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
      decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(dataB64, 'base64')),
        decipher.final()
      ]);
      return decrypted.toString('utf8');
    } catch {
      return null;
    }
  }

  private mapRow(row: GitHubTokenRow): GitHubTokenSummary {
    let scopes: string[] = [];
    try {
      const parsed = JSON.parse(row.scopes_json);
      if (Array.isArray(parsed)) scopes = parsed.map(String);
    } catch {
      scopes = [];
    }

    return {
      id: row.id,
      label: row.label,
      tokenType: (row.token_type as StoredTokenType) || 'unknown',
      maskedPreview: row.masked_preview,
      githubLogin: row.github_login,
      scopes,
      rateLimitRemaining: row.rate_limit_remaining,
      rateLimitLimit: row.rate_limit_limit,
      rateLimitReset: row.rate_limit_reset,
      isActive: Boolean(row.is_active),
      isMultiEnabled: Boolean(row.is_multi_enabled),
      status: (row.status as StoredTokenStatus) || 'UNVERIFIED',
      lastError: row.last_error,
      lastUsedAt: row.last_used_at,
      lastVerifiedAt: row.last_verified_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  public async verifyPlaintextTokenLive(token: string): Promise<LiveVerificationResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('https://api.github.com/user', {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'DeployPulse-Server/1.0',
          Authorization: `Bearer ${token.trim()}`
        },
        signal: controller.signal
      });
      clearTimeout(timer);

      const limit = parseInt(res.headers.get('x-ratelimit-limit') || '60', 10);
      const remaining = parseInt(res.headers.get('x-ratelimit-remaining') || '0', 10);
      const reset = parseInt(res.headers.get('x-ratelimit-reset') || '0', 10);
      const scopesHeader = res.headers.get('x-oauth-scopes') || '';
      const scopes = scopesHeader
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (res.ok) {
        const body = (await res.json()) as { login?: string };
        return {
          valid: true,
          status: remaining === 0 ? 'RATE_LIMITED' : 'VALID',
          githubLogin: body.login || null,
          scopes,
          rateLimitRemaining: remaining,
          rateLimitLimit: limit,
          rateLimitReset: reset,
          error: null
        };
      }

      let message = `GitHub responded with HTTP ${res.status}`;
      try {
        const errBody = (await res.json()) as { message?: string };
        if (errBody.message) message = errBody.message;
      } catch {
        // ignore JSON parse errors
      }

      return {
        valid: false,
        status: res.status === 403 && remaining === 0 ? 'RATE_LIMITED' : 'INVALID',
        githubLogin: null,
        scopes,
        rateLimitRemaining: remaining,
        rateLimitLimit: limit,
        rateLimitReset: reset,
        error: message
      };
    } catch (err: unknown) {
      clearTimeout(timer);
      return {
        valid: false,
        status: 'UNVERIFIED',
        githubLogin: null,
        scopes: [],
        rateLimitRemaining: null,
        rateLimitLimit: null,
        rateLimitReset: null,
        error: err instanceof Error ? err.message : 'Network error verifying GitHub token'
      };
    }
  }

  public listTokens(): GitHubTokenSummary[] {
    const db = this.getDb();
    if (!db) return [];
    const rows = db
      .prepare(
        `SELECT * FROM github_tokens ORDER BY is_active DESC, COALESCE(last_used_at, created_at) DESC, created_at DESC`
      )
      .all() as GitHubTokenRow[];
    return rows.map((r) => this.mapRow(r));
  }

  public getTokenById(id: string): GitHubTokenSummary | null {
    const db = this.getDb();
    if (!db) return null;
    const row = db.prepare('SELECT * FROM github_tokens WHERE id = ?').get(id) as GitHubTokenRow | undefined;
    return row ? this.mapRow(row) : null;
  }

  public async saveToken(input: {
    token: string;
    label?: string;
    activate?: boolean;
    multiEnabled?: boolean;
    skipVerification?: boolean;
  }): Promise<GitHubTokenSummary> {
    const db = this.getDb();
    if (!db) {
      throw new AppError('Database unavailable for token storage.', 500, 'DB_UNAVAILABLE');
    }

    const rawToken = typeof input.token === 'string' ? input.token.trim() : '';
    if (!rawToken || rawToken.length < 10) {
      throw new AppError('Please provide a valid GitHub Personal Access Token.', 400, 'INVALID_TOKEN_FORMAT');
    }

    const verification: LiveVerificationResult = input.skipVerification
      ? {
          valid: true,
          status: 'UNVERIFIED',
          githubLogin: null,
          scopes: [],
          rateLimitRemaining: null,
          rateLimitLimit: null,
          rateLimitReset: null,
          error: null
        }
      : await this.verifyPlaintextTokenLive(rawToken);

    if (!input.skipVerification && verification.status === 'INVALID') {
      throw new AppError(
        `Token rejected by GitHub: ${verification.error || 'Authentication failed.'}`,
        401,
        'GITHUB_TOKEN_INVALID'
      );
    }

    const now = new Date().toISOString();
    const id = `tok_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const tokenType = detectTokenType(rawToken);
    const maskedPreview = maskTokenPreview(rawToken);
    const label =
      (input.label || '').trim() ||
      (verification.githubLogin
        ? `${verification.githubLogin} (${tokenType === 'fine-grained' ? 'Fine-Grained' : 'PAT'})`
        : `${tokenType === 'fine-grained' ? 'Fine-Grained PAT' : 'GitHub PAT'}`);

    const activate = input.activate !== false;
    const multiEnabled = input.multiEnabled !== false;

    const tx = db.transaction(() => {
      if (activate) {
        db.prepare('UPDATE github_tokens SET is_active = 0').run();
      }
      db.prepare(
        `INSERT INTO github_tokens (
          id, label, token_type, masked_preview, encrypted_token, github_login, scopes_json,
          rate_limit_remaining, rate_limit_limit, rate_limit_reset,
          is_active, is_multi_enabled, status, last_error, last_used_at, last_verified_at,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        label.slice(0, 80),
        tokenType,
        maskedPreview,
        this.encrypt(rawToken),
        verification.githubLogin,
        JSON.stringify(verification.scopes),
        verification.rateLimitRemaining,
        verification.rateLimitLimit,
        verification.rateLimitReset,
        activate ? 1 : 0,
        multiEnabled ? 1 : 0,
        verification.status,
        verification.error,
        activate ? now : null,
        input.skipVerification ? null : now,
        now,
        now
      );
    });
    tx();

    const saved = this.getTokenById(id);
    if (!saved) {
      throw new AppError('Failed to retrieve saved token.', 500, 'TOKEN_SAVE_FAILED');
    }
    return saved;
  }

  public activateToken(id: string): GitHubTokenSummary {
    const db = this.getDb();
    if (!db) throw new AppError('Database unavailable.', 500, 'DB_UNAVAILABLE');
    const existing = this.getTokenById(id);
    if (!existing) throw new AppError(`Token '${id}' not found.`, 404, 'TOKEN_NOT_FOUND');

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare('UPDATE github_tokens SET is_active = 0').run();
      db.prepare('UPDATE github_tokens SET is_active = 1, last_used_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
    });
    tx();

    return this.getTokenById(id)!;
  }

  public updateToken(id: string, patch: { label?: string; isMultiEnabled?: boolean }): GitHubTokenSummary {
    const db = this.getDb();
    if (!db) throw new AppError('Database unavailable.', 500, 'DB_UNAVAILABLE');
    const existing = this.getTokenById(id);
    if (!existing) throw new AppError(`Token '${id}' not found.`, 404, 'TOKEN_NOT_FOUND');

    const nextLabel = typeof patch.label === 'string' && patch.label.trim() ? patch.label.trim().slice(0, 80) : existing.label;
    const nextMulti = typeof patch.isMultiEnabled === 'boolean' ? (patch.isMultiEnabled ? 1 : 0) : existing.isMultiEnabled ? 1 : 0;
    const now = new Date().toISOString();

    db.prepare('UPDATE github_tokens SET label = ?, is_multi_enabled = ?, updated_at = ? WHERE id = ?').run(
      nextLabel,
      nextMulti,
      now,
      id
    );
    return this.getTokenById(id)!;
  }

  public async verifySavedToken(id: string): Promise<GitHubTokenSummary> {
    const db = this.getDb();
    if (!db) throw new AppError('Database unavailable.', 500, 'DB_UNAVAILABLE');
    const row = db.prepare('SELECT * FROM github_tokens WHERE id = ?').get(id) as GitHubTokenRow | undefined;
    if (!row) throw new AppError(`Token '${id}' not found.`, 404, 'TOKEN_NOT_FOUND');

    const plaintext = this.decrypt(row.encrypted_token);
    if (!plaintext) {
      throw new AppError('Stored token could not be decrypted.', 500, 'TOKEN_DECRYPT_FAILED');
    }

    const res = await this.verifyPlaintextTokenLive(plaintext);
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE github_tokens
       SET github_login = COALESCE(?, github_login),
           scopes_json = ?,
           rate_limit_remaining = ?,
           rate_limit_limit = ?,
           rate_limit_reset = ?,
           status = ?,
           last_error = ?,
           last_verified_at = ?,
           updated_at = ?
       WHERE id = ?`
    ).run(
      res.githubLogin,
      JSON.stringify(res.scopes),
      res.rateLimitRemaining,
      res.rateLimitLimit,
      res.rateLimitReset,
      res.status,
      res.error,
      now,
      now,
      id
    );

    return this.getTokenById(id)!;
  }

  public deleteToken(id: string): boolean {
    const db = this.getDb();
    if (!db) return false;
    const existing = this.getTokenById(id);
    if (!existing) return false;

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM github_tokens WHERE id = ?').run(id);
      if (existing.isActive) {
        const nextRow = db
          .prepare(
            `SELECT id FROM github_tokens WHERE status != 'INVALID' ORDER BY is_multi_enabled DESC, created_at DESC LIMIT 1`
          )
          .get() as { id: string } | undefined;
        if (nextRow) {
          const now = new Date().toISOString();
          db.prepare('UPDATE github_tokens SET is_active = 1, updated_at = ? WHERE id = ?').run(now, nextRow.id);
        }
      }
    });
    tx();
    return true;
  }

  public getActivePlaintextToken(): string | undefined {
    const db = this.getDb();
    if (db) {
      try {
        const activeRow = db
          .prepare('SELECT encrypted_token FROM github_tokens WHERE is_active = 1 LIMIT 1')
          .get() as { encrypted_token: string } | undefined;
        if (activeRow) {
          const decrypted = this.decrypt(activeRow.encrypted_token);
          if (decrypted) return decrypted;
        }
      } catch {
        // Table may not exist before migrations run
      }
    }
    return config.githubToken;
  }

  public getEnabledPoolTokens(): PoolTokenEntry[] {
    const entries: PoolTokenEntry[] = [];
    const seen = new Set<string>();
    const db = this.getDb();

    if (db) {
      try {
        const rows = db
          .prepare(
            `SELECT id, label, encrypted_token, github_login, rate_limit_remaining
             FROM github_tokens
             WHERE (is_active = 1 OR is_multi_enabled = 1) AND status != 'INVALID'
             ORDER BY is_active DESC, COALESCE(rate_limit_remaining, 5000) DESC, created_at DESC`
          )
          .all() as Array<{
            id: string;
            label: string;
            encrypted_token: string;
            github_login: string | null;
            rate_limit_remaining: number | null;
          }>;

        for (const r of rows) {
          const token = this.decrypt(r.encrypted_token);
          if (token && !seen.has(token)) {
            seen.add(token);
            entries.push({
              id: r.id,
              label: r.label,
              token,
              githubLogin: r.github_login,
              rateLimitRemaining: r.rate_limit_remaining
            });
          }
        }
      } catch {
        // Ignore if table not migrated yet
      }
    }

    if (config.githubToken && !seen.has(config.githubToken)) {
      entries.push({
        id: 'env_fallback',
        label: 'Environment (.env GITHUB_TOKEN)',
        token: config.githubToken,
        githubLogin: config.githubUsername || null,
        rateLimitRemaining: null
      });
    }

    return entries;
  }
}

export const githubTokenVaultService = new GitHubTokenVaultService();
