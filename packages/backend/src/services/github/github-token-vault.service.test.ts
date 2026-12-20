import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../../database/migrations.js';
import {
  GitHubTokenVaultService,
  detectTokenType,
  maskTokenPreview
} from './github-token-vault.service.js';

describe('GitHubTokenVaultService', () => {
  let db: Database.Database;
  let vault: GitHubTokenVaultService;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    runMigrations(db);
    vault = new GitHubTokenVaultService(db);
  });

  afterEach(() => {
    if (db.open) db.close();
  });

  it('detects fine-grained vs classic PATs and masks previews safely', () => {
    expect(detectTokenType('github_pat_11ABC_example1234567890')).toBe('fine-grained');
    expect(detectTokenType('ghp_1234567890abcdefghijklmnopqrstuvwxyz')).toBe('classic');
    expect(maskTokenPreview('github_pat_11ABC_example1234567890')).toBe('github_pat_...7890');
    expect(maskTokenPreview('ghp_1234567890wxyz')).toBe('ghp_...wxyz');
  });

  it('encrypts tokens at rest, supports history, switching, multi-token pool, and safe deletion', async () => {
    const t1 = await vault.saveToken({
      token: 'github_pat_11FIRST_TOKEN_SECRET_VALUE_AAA1',
      label: 'Personal Fine-Grained',
      activate: true,
      multiEnabled: true,
      skipVerification: true
    });

    const t2 = await vault.saveToken({
      token: 'ghp_SECOND_TOKEN_SECRET_VALUE_BBB2',
      label: 'Org Classic PAT',
      activate: false,
      multiEnabled: true,
      skipVerification: true
    });

    expect(t1.maskedPreview).toBe('github_pat_...AAA1');
    expect(t2.maskedPreview).toBe('ghp_...BBB2');
    expect(JSON.stringify(vault.listTokens())).not.toContain('FIRST_TOKEN_SECRET_VALUE');
    expect(JSON.stringify(vault.listTokens())).not.toContain('SECOND_TOKEN_SECRET_VALUE');

    // Active token should be t1
    expect(vault.getActivePlaintextToken()).toBe('github_pat_11FIRST_TOKEN_SECRET_VALUE_AAA1');

    // Pool should contain both tokens (active first)
    const pool = vault.getEnabledPoolTokens();
    expect(pool.length).toBeGreaterThanOrEqual(2);
    expect(pool[0].id).toBe(t1.id);

    // Switch active token to t2
    const activated = vault.activateToken(t2.id);
    expect(activated.isActive).toBe(true);
    expect(vault.getActivePlaintextToken()).toBe('ghp_SECOND_TOKEN_SECRET_VALUE_BBB2');

    // Disable t1 from multi-token pool
    const updated = vault.updateToken(t1.id, { isMultiEnabled: false, label: 'Backup Personal' });
    expect(updated.isMultiEnabled).toBe(false);
    expect(updated.label).toBe('Backup Personal');

    // Delete active t2 -> promotes t1
    expect(vault.deleteToken(t2.id)).toBe(true);
    expect(vault.getActivePlaintextToken()).toBe('github_pat_11FIRST_TOKEN_SECRET_VALUE_AAA1');
  });
});
