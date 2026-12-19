import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../migrations.js';
import { AiRepository } from './ai.repository.js';
import type { AiAnalysisJob, AiCommitAnalysis } from '@deploypulse/shared';

describe('AiRepository', () => {
  let db: Database.Database;
  let repo: AiRepository;

  beforeEach(() => {
    db = new Database(':memory:');
    runMigrations(db);
    repo = new AiRepository(() => db);
  });

  afterEach(() => {
    if (db.open) {
      db.close();
    }
  });

  it('creates and manages AI analysis jobs', () => {
    const job: AiAnalysisJob = {
      id: 'job_test_1',
      repoId: 101,
      repoOwner: 'testowner',
      repoName: 'testrepo',
      commitSha: 'commit123456',
      status: 'PENDING',
      error: null,
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null
    };

    repo.createJob(job);

    const fetched = repo.getJobByRepoAndCommit(101, 'commit123456');
    expect(fetched).not.toBeNull();
    expect(fetched?.status).toBe('PENDING');

    repo.updateJobStatus('job_test_1', 'RUNNING');
    const running = repo.getJobByRepoAndCommit(101, 'commit123456');
    expect(running?.status).toBe('RUNNING');
    expect(running?.startedAt).not.toBeNull();

    repo.updateJobStatus('job_test_1', 'COMPLETED');
    const completed = repo.getJobByRepoAndCommit(101, 'commit123456');
    expect(completed?.status).toBe('COMPLETED');
    expect(completed?.completedAt).not.toBeNull();
  });

  it('saves commit analysis with cascading findings and calculates stats', () => {
    const analysis: AiCommitAnalysis = {
      id: 'ai_an_test_1',
      repoId: 202,
      repoOwner: 'octocat',
      repoName: 'hello-world',
      commitSha: 'sha987654321',
      parentSha: null,
      branch: 'main',
      commitMessage: 'feat: add secure auth flow',
      authorName: 'Octo Cat',
      commitTimestamp: new Date().toISOString(),
      modelName: 'qwen2.5-coder:3b',
      modelVersion: '1.0',
      lifecycleStage: 'REVIEWED',
      commitSummary: {
        title: 'Add secure auth flow',
        description: 'Implements JWT validation middleware',
        filesChanged: 2,
        changeType: ['feature']
      },
      functionalChanges: [
        { area: 'Auth', summary: 'Added bearer auth check', impact: 'ADDED' }
      ],
      findings: [
        {
          id: 'f-1',
          title: 'Hardcoded secret token',
          category: 'security',
          severity: 'CRITICAL',
          confidence: 'HIGH',
          filePath: 'src/auth.ts',
          lineStart: 10,
          lineEnd: 10,
          evidence: 'const secret = "12345";',
          explanation: 'Secret stored in plain text',
          recommendation: 'Use environment variables',
          suggestedPatch: 'const secret = process.env.SECRET;',
          verification: ['Run npm test'],
          remediationStatus: 'VALID',
          remediationReason: 'Remediation is specific and addresses finding',
          remediationChecks: {
            hasRecommendation: true,
            isSpecific: true,
            hasValidFilePath: true,
            hasDiffSyntax: true,
            hasDirectionalCorrectness: true,
            isSafeAdvisory: true
          },
          requiresHumanReview: true
        },
        {
          id: 'f-2',
          title: 'Missing return type',
          category: 'maintainability',
          severity: 'LOW',
          confidence: 'HIGH',
          filePath: 'src/auth.ts',
          lineStart: 15,
          lineEnd: 15,
          evidence: 'function parse() {',
          explanation: 'Explicit return type improves clarity',
          recommendation: 'Add boolean return type',
          suggestedPatch: 'function parse(): boolean {',
          verification: ['Run tsc']
        }
      ],
      architectureReview: {
        assessment: 'Standard middleware architecture',
        concerns: []
      },
      ciStatus: 'SUCCESS',
      deploymentStatus: 'UNKNOWN_OR_NOT_CONFIGURED',
      finalAssessment: {
        status: 'CHANGES_REQUESTED',
        summary: 'Critical security issue must be resolved',
        recommendedNextStep: 'Rotate hardcoded secret'
      },
      limitations: ['Diff bounded'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    repo.saveCommitAnalysis(analysis);

    const fetched = repo.getAnalysisByRepoAndSha('octocat', 'hello-world', 'sha987654321');
    expect(fetched).not.toBeNull();
    expect(fetched?.id).toBe('ai_an_test_1');
    expect(fetched?.findings).toHaveLength(2);
    expect(fetched?.findings[0].severity).toBe('CRITICAL');
    expect(fetched?.findings[0].remediationStatus).toBe('VALID');
    expect(fetched?.findings[0].remediationReason).toBe('Remediation is specific and addresses finding');
    expect(fetched?.findings[0].remediationChecks?.isSafeAdvisory).toBe(true);
    expect(fetched?.findings[0].requiresHumanReview).toBe(true);

    const stats = repo.getStats();
    expect(stats.totalAnalyses).toBe(1);
    expect(stats.totalFindings).toBe(2);
    expect(stats.criticalFindings).toBe(1);
    expect(stats.lowFindings).toBe(1);

    const listRes = repo.listAnalyses({ page: 1, perPage: 10 });
    expect(listRes.totalCount).toBe(1);
    expect(listRes.analyses[0].commitSha).toBe('sha987654321');
  });

  it('prevents finding ID collisions across separate commit analyses with identical finding IDs', () => {
    // Analysis A with finding-1
    const analysisA: AiCommitAnalysis = {
      id: 'ai_an_commit_A',
      repoId: 301,
      repoOwner: 'ownerA',
      repoName: 'repoA',
      commitSha: 'shaA111111',
      parentSha: null,
      branch: 'main',
      commitMessage: 'commit A',
      authorName: 'Dev A',
      commitTimestamp: new Date().toISOString(),
      modelName: 'qwen2.5-coder:3b',
      modelVersion: '1.0',
      lifecycleStage: 'REVIEWED',
      commitSummary: { title: 'A', description: 'A', filesChanged: 1, changeType: ['bug_fix'] },
      functionalChanges: [],
      findings: [
        {
          id: 'finding-1',
          title: 'Finding in Commit A',
          category: 'correctness',
          severity: 'HIGH',
          confidence: 'HIGH',
          filePath: 'src/a.ts',
          lineStart: 1,
          lineEnd: 1,
          evidence: 'a()',
          explanation: 'Bug in A',
          recommendation: 'Fix A',
          suggestedPatch: 'fixA()',
          verification: ['npm test']
        }
      ],
      architectureReview: { assessment: 'Clean', concerns: [] },
      ciStatus: 'NO_WORKFLOW',
      deploymentStatus: 'UNKNOWN_OR_NOT_CONFIGURED',
      finalAssessment: { status: 'CHANGES_REQUESTED', summary: 'Fix needed', recommendedNextStep: 'Fix' },
      limitations: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Analysis B with identically named finding-1
    const analysisB: AiCommitAnalysis = {
      id: 'ai_an_commit_B',
      repoId: 301,
      repoOwner: 'ownerA',
      repoName: 'repoA',
      commitSha: 'shaB222222',
      parentSha: 'shaA111111',
      branch: 'feature-b',
      commitMessage: 'commit B',
      authorName: 'Dev B',
      commitTimestamp: new Date().toISOString(),
      modelName: 'qwen2.5-coder:3b',
      modelVersion: '1.0',
      lifecycleStage: 'REVIEWED',
      commitSummary: { title: 'B', description: 'B', filesChanged: 1, changeType: ['feature'] },
      functionalChanges: [],
      findings: [
        {
          id: 'finding-1', // Identical raw finding ID
          title: 'Finding in Commit B',
          category: 'security',
          severity: 'CRITICAL',
          confidence: 'HIGH',
          filePath: 'src/b.ts',
          lineStart: 5,
          lineEnd: 5,
          evidence: 'b()',
          explanation: 'Bug in B',
          recommendation: 'Fix B',
          suggestedPatch: 'fixB()',
          verification: ['npm test']
        }
      ],
      architectureReview: { assessment: 'Clean', concerns: [] },
      ciStatus: 'NO_WORKFLOW',
      deploymentStatus: 'UNKNOWN_OR_NOT_CONFIGURED',
      finalAssessment: { status: 'CHANGES_REQUESTED', summary: 'Fix needed', recommendedNextStep: 'Fix' },
      limitations: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Both should save cleanly without SQLite UNIQUE constraint failure
    expect(() => repo.saveCommitAnalysis(analysisA)).not.toThrow();
    expect(() => repo.saveCommitAnalysis(analysisB)).not.toThrow();

    const fetchedA = repo.getAnalysisByRepoAndSha('ownerA', 'repoA', 'shaA111111');
    const fetchedB = repo.getAnalysisByRepoAndSha('ownerA', 'repoA', 'shaB222222');

    expect(fetchedA?.findings).toHaveLength(1);
    expect(fetchedB?.findings).toHaveLength(1);
    expect(fetchedA?.findings[0].title).toBe('Finding in Commit A');
    expect(fetchedB?.findings[0].title).toBe('Finding in Commit B');
    expect(fetchedA?.findings[0].id).not.toBe(fetchedB?.findings[0].id);

    const stats = repo.getStats();
    expect(stats.totalAnalyses).toBe(2);
    expect(stats.totalFindings).toBe(2);
  });
});

