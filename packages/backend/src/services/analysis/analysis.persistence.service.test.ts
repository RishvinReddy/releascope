import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../../database/migrations.js';
import { AnalysisRepository } from '../../database/repositories/analysis.repository.js';
import { AnalysisPersistenceService } from './analysis.persistence.service.js';
import type { AnalysisResult } from '@deploypulse/shared';

describe('AnalysisPersistenceService', () => {
  let db: Database.Database;
  let service: AnalysisPersistenceService;

  beforeEach(() => {
    db = new Database(':memory:');
    runMigrations(db);
    const repo = new AnalysisRepository(() => db);
    service = new AnalysisPersistenceService(repo);
  });

  afterEach(() => {
    if (db.open) {
      db.close();
    }
  });

  const createMockResult = (overrides?: Partial<AnalysisResult>): AnalysisResult => ({
    id: 'an_test999',
    repoOwner: 'actions',
    repoName: 'toolkit',
    runId: 40107921601,
    jobId: 120913369258,
    workflowName: 'toolkit-audit',
    branch: 'main',
    commitSha: '67a8b9c',
    jobName: 'Audit',
    failureCategory: 'DEPENDENCY_ERROR',
    categoryDisplayName: 'Dependency',
    severity: 'HIGH',
    matchStrength: 'HIGH',
    summary: 'Audit packages step failed due to security vulnerability.',
    evidence: [
      {
        lineNumber: 142,
        content: 'npm audit found 3 vulnerabilities',
        matchedPattern: 'npm audit',
        ruleId: 'DEP_INSTALL_SCRIPT_FAILED',
        contribution: 'DIRECT'
      }
    ],
    recommendations: [
      'Run npm audit locally to inspect vulnerability details.',
      'Upgrade vulnerable dependency versions in package.json.'
    ],
    createdAt: '2026-10-30T14:00:00.000Z',
    isLogTruncated: false,
    htmlUrl: 'https://github.com/actions/toolkit/actions/runs/40107921601/job/120913369258',
    ...overrides
  });

  it('persists structured analysis and deserializes JSON evidence and recommendations faithfully', () => {
    const analysis = createMockResult();
    const saved = service.saveAnalysis(analysis);

    expect(saved.id).toBe('an_test999');
    expect(saved.failureCategory).toBe('DEPENDENCY_ERROR');
    expect(saved.categoryDisplayName).toBe('Dependency');
    expect(saved.evidence).toHaveLength(1);
    expect(saved.evidence[0].lineNumber).toBe(142);
    expect(saved.evidence[0].content).toContain('npm audit');
    expect(saved.recommendations).toHaveLength(2);
    expect(saved.recommendations[0]).toContain('npm audit');

    // Retrieve by ID
    const retrieved = service.getAnalysisById('an_test999');
    expect(retrieved).toBeDefined();
    expect(retrieved?.repoOwner).toBe('actions');
    expect(retrieved?.runId).toBe(40107921601);
  });

  it('handles re-analysis of the same job by updating the record without duplicate creation', () => {
    const initial = createMockResult();
    service.saveAnalysis(initial);

    const updatedDiagnosis = createMockResult({
      id: 'an_test999_v2', // New ID
      summary: 'Updated diagnosis on second pass',
      severity: 'CRITICAL'
    });

    const saved = service.saveAnalysis(updatedDiagnosis);
    expect(saved.summary).toBe('Updated diagnosis on second pass');
    expect(saved.severity).toBe('CRITICAL');

    // Query history to verify single entry exists
    const history = service.listAnalyses({});
    expect(history.totalCount).toBe(1);
  });

  it('queries paginated and filtered historical analyses', () => {
    service.saveAnalysis(createMockResult({ id: 'an_job_1', jobId: 1, failureCategory: 'DEPENDENCY_ERROR', severity: 'HIGH' }));
    service.saveAnalysis(createMockResult({ id: 'an_job_2', jobId: 2, failureCategory: 'TEST_FAILURE', severity: 'MEDIUM' }));
    service.saveAnalysis(createMockResult({ id: 'an_job_3', jobId: 3, failureCategory: 'BUILD_OR_COMPILATION', severity: 'HIGH' }));

    const history = service.listAnalyses({ page: 1, perPage: 2 });
    expect(history.totalCount).toBe(3);
    expect(history.totalPages).toBe(2);
    expect(history.analyses).toHaveLength(2);

    const filtered = service.listAnalyses({ failureCategory: 'TEST_FAILURE' });
    expect(filtered.totalCount).toBe(1);
    expect(filtered.analyses[0].failureCategory).toBe('TEST_FAILURE');
  });

  it('returns null when querying non-existent analysis ID', () => {
    const result = service.getAnalysisById('non_existent_id');
    expect(result).toBeNull();
  });
});
