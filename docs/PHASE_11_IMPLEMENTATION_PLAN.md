# DeployPulse — Phase 11 Implementation Plan: Real GitHub Account Integration

**Document Version:** 1.0.0  
**Target Account:** `YashwanthNavari`  
**Date:** October 31, 2026  
**Status:** In Progress — Phase 11A Active  

---

## 1. Incremental Execution Roadmap

Phase 11 implements real GitHub account integration across 10 disciplined, sequential milestones:

```text
[Phase 11A: Auth & Account Discovery] ===> Active Step (Connection, Account, Repositories, Permissions)
                |
                v
[Phase 11B: All-Repository Monitoring] ===> (Polling scheduler, checkpoint tracking, repo toggle)
                |
                v
[Phase 11C: Commit Detection]        ===> (Commit metadata, changed files, Compare API)
                |
                v
[Phase 11D: CI/CD Workflow Tracking] ===> (Real Actions runs, jobs, steps, status breakdown)
                |
                v
[Phase 11E: Real Job-Log Retrieval]  ===> (Live download, 302 redirect tracking, auth stripping)
                |
                v
[Phase 11F: Real Failure Diagnosis]  ===> (47-rule engine analysis on genuine logs)
                |
                v
[Phase 11G: Deployment Monitoring]   ===> (GitHub Deployments API & status tracking)
                |
                v
[Phase 11H: Suggested Code Fixes]    ===> (Repository file retrieval, diff generation, verification steps)
                |
                v
[Phase 11I: Frontend Integration]    ===> (Activity dashboard, account pill, commit drawer, diff viewer)
                |
                v
[Phase 11J: Final Security & E2E]    ===> (Zero fake data validation, full test run, live push test)
```

---

## 2. Phase 11A Specification: Authentication & Account Discovery

### Objectives
1. Verify configured GitHub token against `https://api.github.com/user`.
2. Confirm authenticated login matches `YashwanthNavari`.
3. Retrieve all accessible repositories (public and private) using pagination.
4. Capture repository metadata: full name, visibility, default branch, URLs, and permission flags.
5. Provide actionable error envelopes on authentication or permission failure.

### API Endpoints
- `GET /api/github/connection`: Checks whether the configured token is valid and active.
- `GET /api/github/account`: Returns authenticated user profile, avatar, repo count, and creation date.
- `GET /api/github/repositories`: Returns paginated list of accessible repositories with visibility and branch.
- `GET /api/github/permissions`: Returns verified token scopes and hourly rate-limit status.

---

## 3. Subsequent Phases Summary

- **Phase 11B (All-Repository Monitoring):** Background scheduler with 30-second polling interval, rate-limit awareness, and per-repository enable/disable toggles.
- **Phase 11C (Commit Detection):** Detects new commits per repository, captures author, timestamp, parent, and changed file lists via GitHub Compare API.
- **Phase 11D (Workflow Monitoring):** Correlates commits with GitHub Actions workflow runs, jobs, and step execution statuses.
- **Phase 11E (Job-Log Retrieval):** Connects genuine failed jobs to `LogProcessor` with streaming 10 MB limit and credential redaction.
- **Phase 11F (Failure Diagnosis):** Dispatches sanitized logs to the 47-rule diagnostic engine.
- **Phase 11G (Deployment Monitoring):** Inspects GitHub Deployments API for environment deployment outcomes.
- **Phase 11H (Suggested Code Fixes):** Fetches affected repository files via GitHub Contents API, analyzes error lines, and generates clean unified diffs with verification commands without modifying repositories.
- **Phase 11I (Frontend Extensions):** Real activity stream, repository monitoring toggles, commit inspection view, and suggested fix diff viewer.
- **Phase 11J (Final Validation):** End-to-end verification against live repositories with zero fabricated data.
