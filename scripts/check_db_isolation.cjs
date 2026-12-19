const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.resolve('data', 'deploypulse.sqlite');
const db = new Database(dbPath, { readonly: true });

const e2eCommits = db.prepare("SELECT count(*) as c FROM monitoring_events WHERE commit_sha LIKE 'sha_%'").get();
const e2eBranches = db.prepare("SELECT count(*) as c FROM monitored_branches WHERE branch_name IN ('feature/payment', 'feature/test-policy', 'feature/in-flight', 'feature/lifecycle')").get();
const e2eRepos = db.prepare("SELECT count(*) as c FROM monitored_repositories WHERE repo_id = 1001").get();

console.log('E2E Commits in Persistent DB:', e2eCommits.c);
console.log('E2E Branches in Persistent DB:', e2eBranches.c);
console.log('E2E Repositories (1001) in Persistent DB:', e2eRepos.c);

db.close();

