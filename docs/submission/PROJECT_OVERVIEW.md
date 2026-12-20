# Project Overview

- **Product Name:** Releascope
- **Category:** Software Delivery Intelligence & Release Assurance
- **Tagline:** *See the evidence. Ship with confidence.*
- **Core Principle:** *AI assists. Evidence validates. Engineers decide.*
- **Event:** Winter Hacks 2026 — Bharat Builds Tour (WeMakeDevs × AWS Builder Center)
- **Team:** Build Bros (`CBFR26`)

## What Releascope Is

Releascope is a TypeScript monorepo (React 18.3 frontend, Express 4 backend, SQLite WAL persistence, shared contract package) designed to help software and DevOps engineers monitor GitHub Actions pipelines, triage failed CI jobs with deterministic rules, inspect code changes in a path-validated workspace, run optional local AI investigations via Ollama, and archive tamper-evident release-evidence bundles to Amazon S3.

## Target Users

- **Software Engineers:** Investigate failing CI runs without manually scrolling through megabytes of raw logs.
- **DevOps & SRE Engineers:** Monitor multi-branch GitHub repositories with conditional ETag polling and inspect system health.
- **Release Managers & Technical Evaluators:** Verify deterministic release gates, review grounded remediation diffs, and audit evidence.

## Winter Hacks 2026 Theme Alignment

Releascope is a general-purpose software delivery intelligence platform, not a consumer winter app. To demonstrate winter-season operational value clearly, Releascope includes a reproducible **Winter Relief Dispatch** simulation (`POST /api/demo/winter-relief`) showing how deterministic release assurance prevents a `temperature <= 0` → `temperature < 0` threshold regression from silently dropping `0°C` cold-weather alerts in production.

## Related Documents

- [Problem Statement](PROBLEM_STATEMENT.md)
- [Solution & Value Proposition](SOLUTION_AND_VALUE_PROPOSITION.md)
- [Submission Checklist](SUBMISSION_CHECKLIST.md)
