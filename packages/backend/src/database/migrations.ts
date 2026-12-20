import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';

export interface Migration {
  version: number;
  name: string;
  up: (db: Database.Database) => void;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: '001_initial_schema',
    up: (db: Database.Database) => {
      // 1. Ensure migrations table exists
      db.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          version INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          applied_at TEXT NOT NULL
        );
      `);

      // 2. Create analyses table
      db.exec(`
        CREATE TABLE IF NOT EXISTS analyses (
          id TEXT PRIMARY KEY,
          repo_owner TEXT NOT NULL,
          repo_name TEXT NOT NULL,
          run_id INTEGER NOT NULL,
          job_id INTEGER NOT NULL,
          workflow_name TEXT NOT NULL,
          branch TEXT NOT NULL,
          commit_sha TEXT NOT NULL,
          job_name TEXT NOT NULL,
          failure_category TEXT NOT NULL,
          severity TEXT NOT NULL,
          match_strength TEXT NOT NULL,
          summary TEXT NOT NULL,
          evidence_json TEXT NOT NULL,
          recommendations_json TEXT NOT NULL,
          is_log_truncated INTEGER NOT NULL DEFAULT 0,
          html_url TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CONSTRAINT uq_analyses_repo_run_job UNIQUE (repo_owner, repo_name, run_id, job_id)
        );
      `);

      // 3. Create indexes
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_analyses_repo ON analyses (repo_owner, repo_name);
        CREATE INDEX IF NOT EXISTS idx_analyses_run ON analyses (run_id);
        CREATE INDEX IF NOT EXISTS idx_analyses_job ON analyses (job_id);
        CREATE INDEX IF NOT EXISTS idx_analyses_category ON analyses (failure_category);
        CREATE INDEX IF NOT EXISTS idx_analyses_severity ON analyses (severity);
        CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses (created_at DESC);
      `);
    }
  },
  {
    version: 2,
    name: '002_monitoring_schema',
    up: (db: Database.Database) => {
      // 1. Monitored Repositories table
      db.exec(`
        CREATE TABLE IF NOT EXISTS monitored_repositories (
          id TEXT PRIMARY KEY,
          repo_id INTEGER NOT NULL UNIQUE,
          repo_owner TEXT NOT NULL,
          repo_name TEXT NOT NULL,
          full_name TEXT NOT NULL UNIQUE,
          is_monitored INTEGER NOT NULL DEFAULT 1,
          default_branch TEXT NOT NULL DEFAULT 'main',
          visibility TEXT NOT NULL DEFAULT 'public',
          html_url TEXT NOT NULL,
          is_private INTEGER NOT NULL DEFAULT 0,
          is_archived INTEGER NOT NULL DEFAULT 0,
          is_disabled INTEGER NOT NULL DEFAULT 0,
          last_polled_at TEXT,
          last_commit_sha TEXT,
          last_error TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);

      // 2. Monitoring Checkpoints table (per repo / branch)
      db.exec(`
        CREATE TABLE IF NOT EXISTS monitoring_checkpoints (
          id TEXT PRIMARY KEY,
          repo_id INTEGER NOT NULL,
          branch TEXT NOT NULL,
          last_commit_sha TEXT NOT NULL,
          last_polled_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CONSTRAINT uq_checkpoints_repo_branch UNIQUE (repo_id, branch)
        );
      `);

      // 3. Monitoring Events table (commits detected)
      db.exec(`
        CREATE TABLE IF NOT EXISTS monitoring_events (
          id TEXT PRIMARY KEY,
          repo_id INTEGER NOT NULL,
          repo_owner TEXT NOT NULL,
          repo_name TEXT NOT NULL,
          event_type TEXT NOT NULL DEFAULT 'COMMIT',
          commit_sha TEXT NOT NULL,
          commit_message TEXT NOT NULL,
          author_name TEXT NOT NULL,
          author_email TEXT NOT NULL,
          commit_timestamp TEXT NOT NULL,
          parent_sha TEXT,
          branch TEXT NOT NULL,
          changed_files_count INTEGER NOT NULL DEFAULT 0,
          additions INTEGER NOT NULL DEFAULT 0,
          deletions INTEGER NOT NULL DEFAULT 0,
          files_json TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL,
          CONSTRAINT uq_monitoring_events_commit UNIQUE (repo_id, commit_sha)
        );
      `);

      // 4. Performance Indexes
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_monitored_repos_active ON monitored_repositories (is_monitored);
        CREATE INDEX IF NOT EXISTS idx_monitored_repos_owner ON monitored_repositories (repo_owner);
        CREATE INDEX IF NOT EXISTS idx_checkpoints_repo ON monitoring_checkpoints (repo_id);
        CREATE INDEX IF NOT EXISTS idx_monitoring_events_repo ON monitoring_events (repo_id);
        CREATE INDEX IF NOT EXISTS idx_monitoring_events_sha ON monitoring_events (commit_sha);
        CREATE INDEX IF NOT EXISTS idx_monitoring_events_created ON monitoring_events (created_at DESC);
      `);
    }
  },
  {
    version: 3,
    name: '003_ai_commit_intelligence',
    up: (db: Database.Database) => {
      // 1. AI Analysis Jobs Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS ai_analysis_jobs (
          id TEXT PRIMARY KEY,
          repo_id INTEGER NOT NULL,
          repo_owner TEXT NOT NULL,
          repo_name TEXT NOT NULL,
          commit_sha TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'PENDING',
          error TEXT,
          created_at TEXT NOT NULL,
          started_at TEXT,
          completed_at TEXT
        );
      `);

      // 2. AI Commit Analyses Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS ai_commit_analyses (
          id TEXT PRIMARY KEY,
          repo_id INTEGER NOT NULL,
          repo_owner TEXT NOT NULL,
          repo_name TEXT NOT NULL,
          commit_sha TEXT NOT NULL,
          parent_sha TEXT,
          branch TEXT NOT NULL,
          commit_message TEXT NOT NULL,
          author_name TEXT NOT NULL,
          commit_timestamp TEXT NOT NULL,
          model_name TEXT NOT NULL,
          model_version TEXT NOT NULL,
          lifecycle_stage TEXT NOT NULL,
          commit_summary_json TEXT NOT NULL,
          functional_changes_json TEXT NOT NULL,
          architecture_review_json TEXT NOT NULL,
          ci_status TEXT NOT NULL DEFAULT 'NO_WORKFLOW',
          ci_workflow_name TEXT,
          ci_run_id INTEGER,
          ci_job_failures_count INTEGER NOT NULL DEFAULT 0,
          deterministic_correlation_json TEXT,
          deployment_status TEXT NOT NULL DEFAULT 'UNKNOWN_OR_NOT_CONFIGURED',
          deployment_environment TEXT,
          deployment_details TEXT,
          final_assessment_json TEXT NOT NULL,
          limitations_json TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CONSTRAINT uq_ai_commit_analyses UNIQUE (repo_id, commit_sha)
        );
      `);

      // 3. AI Findings Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS ai_findings (
          id TEXT PRIMARY KEY,
          analysis_id TEXT NOT NULL,
          title TEXT NOT NULL,
          category TEXT NOT NULL,
          severity TEXT NOT NULL,
          confidence TEXT NOT NULL,
          file_path TEXT NOT NULL,
          line_start INTEGER,
          line_end INTEGER,
          evidence TEXT NOT NULL,
          explanation TEXT NOT NULL,
          why_it_matters TEXT,
          recommendation TEXT NOT NULL,
          suggested_patch TEXT,
          verification_json TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL,
          FOREIGN KEY (analysis_id) REFERENCES ai_commit_analyses(id) ON DELETE CASCADE
        );
      `);

      // 4. Performance Indexes for AI Intelligence
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_ai_jobs_status ON ai_analysis_jobs (status);
        CREATE INDEX IF NOT EXISTS idx_ai_jobs_repo_sha ON ai_analysis_jobs (repo_id, commit_sha);
        CREATE INDEX IF NOT EXISTS idx_ai_analyses_repo ON ai_commit_analyses (repo_owner, repo_name);
        CREATE INDEX IF NOT EXISTS idx_ai_analyses_sha ON ai_commit_analyses (commit_sha);
        CREATE INDEX IF NOT EXISTS idx_ai_analyses_lifecycle ON ai_commit_analyses (lifecycle_stage);
        CREATE INDEX IF NOT EXISTS idx_ai_analyses_created ON ai_commit_analyses (created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_ai_findings_analysis ON ai_findings (analysis_id);
        CREATE INDEX IF NOT EXISTS idx_ai_findings_severity ON ai_findings (severity);
        CREATE INDEX IF NOT EXISTS idx_ai_findings_category ON ai_findings (category);
      `);
    }
  },
  {
    version: 4,
    name: '004_ai_remediation_enforcement',
    up: (db: Database.Database) => {
      // Add remediation validation fields to ai_findings
      db.exec(`
        ALTER TABLE ai_findings ADD COLUMN remediation_status TEXT;
        ALTER TABLE ai_findings ADD COLUMN remediation_reason TEXT;
        ALTER TABLE ai_findings ADD COLUMN remediation_checks_json TEXT;
        ALTER TABLE ai_findings ADD COLUMN requires_human_review INTEGER DEFAULT 1;
        CREATE INDEX IF NOT EXISTS idx_ai_findings_remediation ON ai_findings (remediation_status);
      `);
    }
  },
  {
    version: 5,
    name: '005_ai_directional_diff',
    up: (db: Database.Database) => {
      // Add directional diff summary column to ai_commit_analyses
      db.exec(`
        ALTER TABLE ai_commit_analyses ADD COLUMN directional_diff_json TEXT;
      `);
    }
  },
  {
    version: 6,
    name: '006_multi_branch_monitoring',
    up: (db: Database.Database) => {
      // 1. Monitored Branches table
      db.exec(`
        CREATE TABLE IF NOT EXISTS monitored_branches (
          id TEXT PRIMARY KEY,
          repo_id INTEGER NOT NULL,
          repo_owner TEXT NOT NULL,
          repo_name TEXT NOT NULL,
          branch_name TEXT NOT NULL,
          is_default INTEGER NOT NULL DEFAULT 0,
          is_monitored INTEGER NOT NULL DEFAULT 1,
          is_protected INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'ACTIVE',
          last_commit_sha TEXT,
          last_polled_at TEXT,
          last_error TEXT,
          ai_analysis_policy TEXT NOT NULL DEFAULT 'DEFAULT_BRANCH_ONLY',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CONSTRAINT uq_monitored_branches UNIQUE (repo_id, branch_name),
          FOREIGN KEY (repo_id) REFERENCES monitored_repositories(repo_id) ON DELETE CASCADE
        );
      `);

      // 2. Branch Observations table (many-to-many commit to branch observation with timestamp)
      db.exec(`
        CREATE TABLE IF NOT EXISTS branch_observations (
          id TEXT PRIMARY KEY,
          repo_id INTEGER NOT NULL,
          branch_name TEXT NOT NULL,
          commit_sha TEXT NOT NULL,
          observed_at TEXT NOT NULL,
          is_head INTEGER NOT NULL DEFAULT 1,
          CONSTRAINT uq_branch_observations UNIQUE (repo_id, branch_name, commit_sha),
          FOREIGN KEY (repo_id) REFERENCES monitored_repositories(repo_id) ON DELETE CASCADE
        );
      `);

      // 3. Performance Indexes
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_monitored_branches_repo ON monitored_branches (repo_id);
        CREATE INDEX IF NOT EXISTS idx_monitored_branches_active ON monitored_branches (repo_id, is_monitored, status);
        CREATE INDEX IF NOT EXISTS idx_monitored_branches_default ON monitored_branches (repo_id, is_default);
        CREATE INDEX IF NOT EXISTS idx_branch_obs_repo_sha ON branch_observations (repo_id, commit_sha);
        CREATE INDEX IF NOT EXISTS idx_branch_obs_branch ON branch_observations (repo_id, branch_name);
      `);

      // 4. Columns on monitored_repositories for branch statistics and discovery truncation
      db.exec(`
        ALTER TABLE monitored_repositories ADD COLUMN monitored_branches_count INTEGER NOT NULL DEFAULT 1;
        ALTER TABLE monitored_repositories ADD COLUMN total_branches_count INTEGER NOT NULL DEFAULT 1;
        ALTER TABLE monitored_repositories ADD COLUMN is_branch_discovery_truncated INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE monitored_repositories ADD COLUMN last_branch_discovery_at TEXT;
      `);

      // 5. Columns on monitoring_events for multi-branch observation tracking
      db.exec(`
        ALTER TABLE monitoring_events ADD COLUMN initial_branch TEXT;
        ALTER TABLE monitoring_events ADD COLUMN all_observed_branches_json TEXT DEFAULT '[]';
        ALTER TABLE monitoring_events ADD COLUMN ai_status TEXT;
      `);

      // 6. Initial Seeding: Seed default branch for all existing monitored repositories
      const existingRepos = db.prepare('SELECT repo_id, repo_owner, repo_name, default_branch, is_monitored, last_commit_sha, last_polled_at, last_error, created_at, updated_at FROM monitored_repositories').all() as any[];

      const insertBranch = db.prepare(`
        INSERT OR IGNORE INTO monitored_branches (
          id, repo_id, repo_owner, repo_name, branch_name, is_default, is_monitored, is_protected,
          status, last_commit_sha, last_polled_at, last_error, ai_analysis_policy, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 1, ?, 0, 'ACTIVE', ?, ?, ?, 'DEFAULT_BRANCH_ONLY', ?, ?)
      `);

      const insertObs = db.prepare(`
        INSERT OR IGNORE INTO branch_observations (
          id, repo_id, branch_name, commit_sha, observed_at, is_head
        ) VALUES (?, ?, ?, ?, ?, 1)
      `);

      for (const repo of existingRepos) {
        const branchName = repo.default_branch || 'main';
        const hash = createHash('sha256').update(branchName).digest('hex').substring(0, 16);
        const branchId = `br_${repo.repo_id}_${hash}`;

        insertBranch.run(
          branchId,
          repo.repo_id,
          repo.repo_owner,
          repo.repo_name,
          branchName,
          repo.is_monitored,
          repo.last_commit_sha,
          repo.last_polled_at,
          repo.last_error,
          repo.created_at,
          repo.updated_at
        );

        if (repo.last_commit_sha) {
          const obsId = `obs_${repo.repo_id}_${repo.last_commit_sha.substring(0, 12)}_${hash.substring(0, 8)}`;
          insertObs.run(
            obsId,
            repo.repo_id,
            branchName,
            repo.last_commit_sha,
            repo.last_polled_at || repo.created_at
          );
        }
      }
    }
  },
  {
    version: 7,
    name: '007_code_studio',
    up: (db: Database.Database) => {
      // 1. Code Studio Workspaces
      db.exec(`
        CREATE TABLE IF NOT EXISTS code_workspaces (
          id TEXT PRIMARY KEY,
          repo_id INTEGER NOT NULL,
          repo_owner TEXT NOT NULL,
          repo_name TEXT NOT NULL,
          branch_name TEXT NOT NULL,
          base_commit_sha TEXT NOT NULL,
          title TEXT NOT NULL,
          is_active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);

      // 2. Workspace File Baselines (Immutable cache of fetched blobs)
      db.exec(`
        CREATE TABLE IF NOT EXISTS code_workspace_files (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          file_path TEXT NOT NULL,
          blob_sha TEXT NOT NULL,
          file_size INTEGER NOT NULL,
          encoding TEXT NOT NULL DEFAULT 'utf-8',
          baseline_content TEXT NOT NULL,
          created_at TEXT NOT NULL,
          CONSTRAINT uq_workspace_file UNIQUE (workspace_id, file_path),
          FOREIGN KEY (workspace_id) REFERENCES code_workspaces(id) ON DELETE CASCADE
        );
      `);

      // 3. Local File Changes (Mutable working-copy layer)
      db.exec(`
        CREATE TABLE IF NOT EXISTS code_file_changes (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          file_path TEXT NOT NULL,
          change_type TEXT NOT NULL, -- 'MODIFIED', 'ADDED', 'DELETED'
          working_content TEXT NOT NULL,
          diff_text TEXT,
          is_staged INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          CONSTRAINT uq_workspace_change UNIQUE (workspace_id, file_path),
          FOREIGN KEY (workspace_id) REFERENCES code_workspaces(id) ON DELETE CASCADE
        );
      `);

      // 4. Code Studio Analysis Sessions
      db.exec(`
        CREATE TABLE IF NOT EXISTS code_analysis_sessions (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          session_type TEXT NOT NULL, -- 'FILE', 'REPOSITORY', 'SELECTION'
          target_file TEXT,
          model_name TEXT NOT NULL DEFAULT 'qwen2.5-coder:3b',
          status TEXT NOT NULL DEFAULT 'COMPLETED', -- 'QUEUED', 'RUNNING', 'COMPLETED', 'FAILED'
          summary TEXT NOT NULL,
          findings_count INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          FOREIGN KEY (workspace_id) REFERENCES code_workspaces(id) ON DELETE CASCADE
        );
      `);

      // 5. Code Studio Findings
      db.exec(`
        CREATE TABLE IF NOT EXISTS code_analysis_findings (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL,
          category TEXT NOT NULL,
          severity TEXT NOT NULL,
          title TEXT NOT NULL,
          file_path TEXT NOT NULL,
          line_start INTEGER,
          line_end INTEGER,
          evidence TEXT NOT NULL,
          explanation TEXT NOT NULL,
          suggested_action TEXT NOT NULL,
          detection_source TEXT NOT NULL, -- 'STATIC_ANALYZER', 'QWEN_INTERPRETATION'
          created_at TEXT NOT NULL,
          FOREIGN KEY (session_id) REFERENCES code_analysis_sessions(id) ON DELETE CASCADE
        );
      `);

      // 6. Code Studio AI Conversations
      db.exec(`
        CREATE TABLE IF NOT EXISTS code_ai_conversations (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          role TEXT NOT NULL, -- 'user', 'assistant', 'system'
          content TEXT NOT NULL,
          context_file TEXT,
          context_lines TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (workspace_id) REFERENCES code_workspaces(id) ON DELETE CASCADE
        );
      `);

      // 7. Code Studio Generated Patches & Reviews
      db.exec(`
        CREATE TABLE IF NOT EXISTS code_generated_patches (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          operation TEXT NOT NULL,
          target_file TEXT NOT NULL,
          summary TEXT NOT NULL,
          explanation TEXT NOT NULL,
          original_content TEXT NOT NULL,
          modified_content TEXT NOT NULL,
          patch_diff TEXT NOT NULL,
          validation_status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'VALID', 'INVALID'
          validation_details TEXT,
          review_status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'ACCEPTED', 'REJECTED'
          rejection_reason TEXT,
          created_at TEXT NOT NULL,
          reviewed_at TEXT,
          FOREIGN KEY (workspace_id) REFERENCES code_workspaces(id) ON DELETE CASCADE
        );
      `);

      // Performance Indexes
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_code_workspaces_repo ON code_workspaces (repo_id, branch_name);
        CREATE INDEX IF NOT EXISTS idx_code_workspace_files_path ON code_workspace_files (workspace_id, file_path);
        CREATE INDEX IF NOT EXISTS idx_code_file_changes_path ON code_file_changes (workspace_id, file_path);
        CREATE INDEX IF NOT EXISTS idx_code_findings_session ON code_analysis_findings (session_id);
        CREATE INDEX IF NOT EXISTS idx_code_findings_severity ON code_analysis_findings (severity);
        CREATE INDEX IF NOT EXISTS idx_code_ai_conv_workspace ON code_ai_conversations (workspace_id, created_at ASC);
        CREATE INDEX IF NOT EXISTS idx_code_patches_workspace ON code_generated_patches (workspace_id, review_status);
      `);
    }
  },
  {
    version: 8,
    name: '008_app_settings',
    up: (db: Database.Database) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
    }
  },
  {
    version: 9,
    name: '009_ai_chat',
    up: (db: Database.Database) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS ai_chat_conversations (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          context_type TEXT NOT NULL DEFAULT 'general',
          context_id TEXT,
          context_label TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ai_chat_messages (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          model TEXT,
          status TEXT NOT NULL DEFAULT 'COMPLETED',
          metadata_json TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (conversation_id) REFERENCES ai_chat_conversations(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_ai_chat_conv_updated ON ai_chat_conversations (updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_ai_chat_msg_conv ON ai_chat_messages (conversation_id, created_at ASC);
      `);
    }
  },
  {
    version: 10,
    name: '010_ai_workspaces',
    up: (db: Database.Database) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS ai_chat_workspaces (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          scope_mode TEXT NOT NULL DEFAULT 'single_repo',
          selected_repos_json TEXT NOT NULL DEFAULT '[]',
          pinned_repos_json TEXT NOT NULL DEFAULT '[]',
          branch_by_repo_json TEXT NOT NULL DEFAULT '{}',
          preferences_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          last_used_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_ai_workspaces_last_used ON ai_chat_workspaces (last_used_at DESC);
      `);
    }
  },
  {
    version: 11,
    name: '011_github_tokens',
    up: (db: Database.Database) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS github_tokens (
          id TEXT PRIMARY KEY,
          label TEXT NOT NULL,
          token_type TEXT NOT NULL DEFAULT 'unknown',
          masked_preview TEXT NOT NULL,
          encrypted_token TEXT NOT NULL,
          github_login TEXT,
          scopes_json TEXT NOT NULL DEFAULT '[]',
          rate_limit_remaining INTEGER,
          rate_limit_limit INTEGER,
          rate_limit_reset INTEGER,
          is_active INTEGER NOT NULL DEFAULT 0,
          is_multi_enabled INTEGER NOT NULL DEFAULT 1,
          status TEXT NOT NULL DEFAULT 'UNVERIFIED',
          last_error TEXT,
          last_used_at TEXT,
          last_verified_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_github_tokens_active ON github_tokens (is_active DESC, last_used_at DESC);
      `);
    }
  },
  {
    version: 12,
    name: '012_local_ai_downloads',
    up: (db: Database.Database) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS local_ai_downloads (
          id TEXT PRIMARY KEY,
          model_name TEXT NOT NULL,
          status TEXT NOT NULL,
          phase TEXT NOT NULL,
          total_bytes INTEGER,
          completed_bytes INTEGER,
          percent INTEGER,
          indeterminate INTEGER NOT NULL DEFAULT 1,
          error TEXT,
          started_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          completed_at TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_local_ai_downloads_started ON local_ai_downloads (started_at DESC);
      `);
    }
  }
];

/**
 * Run all pending migrations on the target database instance.
 */
export function runMigrations(db: Database.Database): number {
  // Ensure schema_migrations table exists
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedVersions = new Set<number>(
    (db.prepare('SELECT version FROM schema_migrations').all() as { version: number }[]).map(r => r.version)
  );

  let appliedCount = 0;

  for (const migration of MIGRATIONS) {
    if (!appliedVersions.has(migration.version)) {
      const applyMigration = db.transaction(() => {
        migration.up(db);
        db.prepare(
          'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
        ).run(migration.version, migration.name, new Date().toISOString());
      });

      applyMigration();
      appliedCount++;
    }
  }

  return appliedCount;
}
