-- DeployPulse Database Schema

-- Schema migrations tracking table
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);

-- Analyses history table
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

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_analyses_repo ON analyses (repo_owner, repo_name);
CREATE INDEX IF NOT EXISTS idx_analyses_run ON analyses (run_id);
CREATE INDEX IF NOT EXISTS idx_analyses_job ON analyses (job_id);
CREATE INDEX IF NOT EXISTS idx_analyses_category ON analyses (failure_category);
CREATE INDEX IF NOT EXISTS idx_analyses_severity ON analyses (severity);
CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses (created_at DESC);

-- Monitored Repositories table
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

-- Monitoring Checkpoints table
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

-- Monitoring Events table (Detected commits and activities)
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

-- Monitoring Indexes
CREATE INDEX IF NOT EXISTS idx_monitored_repos_active ON monitored_repositories (is_monitored);
CREATE INDEX IF NOT EXISTS idx_monitored_repos_owner ON monitored_repositories (repo_owner);
CREATE INDEX IF NOT EXISTS idx_checkpoints_repo ON monitoring_checkpoints (repo_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_events_repo ON monitoring_events (repo_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_events_sha ON monitoring_events (commit_sha);
CREATE INDEX IF NOT EXISTS idx_monitoring_events_created ON monitoring_events (created_at DESC);

