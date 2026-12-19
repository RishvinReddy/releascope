import { Router, Request, Response, NextFunction } from 'express';
import { logNormalizer } from '../services/logs/log.normalizer.js';
import { logRedactor } from '../services/logs/log.redactor.js';
import type { ProcessedJobLog } from '../services/logs/log.types.js';
import { analyzerEngine } from '../services/analyzer/analyzer.engine.js';
import { analysisPersistenceService } from '../services/analysis/analysis.persistence.service.js';
import { s3EvidenceService } from '../services/aws/s3-evidence.service.js';

const WINTER_RELIEF_RAW_LOG = [
  '2026-12-19T16:40:01.102Z ##[group]Run npm test --workspace=@winter-relief/dispatch',
  '2026-12-19T16:40:02.410Z > @winter-relief/dispatch@1.4.2 test',
  '2026-12-19T16:40:02.411Z > vitest run',
  '2026-12-19T16:40:03.900Z  FAIL  src/services/shelter-priority.test.ts > ShelterPriorityEngine > triggers CRITICAL_WINTER_ALERT when temperature <= 0C (missed at 0C due to < 0 regression)',
  '2026-12-19T16:40:03.902Z AssertionError: expected "NORMAL" to be "CRITICAL_WINTER_ALERT" (input temperature: 0C; condition changed from temperature <= 0 to temperature < 0)',
  '2026-12-19T16:40:03.903Z     at src/services/shelter-priority.test.ts:42:21',
  '2026-12-19T16:40:04.010Z  Test Files  1 failed | 4 passed (5)',
  '2026-12-19T16:40:04.011Z       Tests  1 failed | 18 passed (19)',
  '2026-12-19T16:40:04.050Z ##[error]Process completed with exit code 1.'
].join('\n');

export function createDemoRouter(): Router {
  const router = Router();

  router.get('/demo/winter-relief', (_req: Request, res: Response) => {
    const existing = analysisPersistenceService.getAnalysisByJob(
      'build-bros',
      'winter-relief-dispatch',
      20261219,
      9001
    );

    res.json({
      simulated: true,
      scenario: 'Winter Relief Dispatch — Sub-Zero Alert Threshold Regression',
      repository: 'build-bros/winter-relief-dispatch',
      seeded: Boolean(existing),
      analysisId: existing?.id ?? null
    });
  });

  router.post('/demo/winter-relief', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const normalized = logNormalizer.normalize(WINTER_RELIEF_RAW_LOG);
      const redacted = logRedactor.redact(normalized.content);
      const rawBytes = Buffer.byteLength(WINTER_RELIEF_RAW_LOG, 'utf8');
      const processedLog: ProcessedJobLog = {
        repoOwner: 'build-bros',
        repoName: 'winter-relief-dispatch',
        runId: 20261219,
        jobId: 9001,
        jobName: 'test-dispatch-engine (SIMULATED DEMO)',
        conclusion: 'failure',
        sanitizedContent: redacted.sanitizedContent,
        linesCount: normalized.linesCount,
        processedSizeBytes: Buffer.byteLength(redacted.sanitizedContent, 'utf8'),
        originalSizeBytes: rawBytes,
        isTruncated: false,
        redactionCount: redacted.redactionCount,
        redactionsByPattern: redacted.redactionsByPattern,
        processedAt: new Date().toISOString()
      };

      const analysis = analyzerEngine.analyzeJobLog(processedLog, {
        workflowName: 'Winter Relief CI Gate [SIMULATED DEMO]',
        branch: 'release/winter-2026-patch',
        commitSha: 'w1nt3r2026demo99a1b2c3d4e5f6',
        htmlUrl: 'https://github.com/build-bros/winter-relief-dispatch/actions/runs/20261219'
      });

      const saved = analysisPersistenceService.saveAnalysis(analysis);

      const s3Archive = await s3EvidenceService.archiveEvidenceBundle({
        kind: 'ANALYSIS',
        owner: saved.repoOwner,
        repo: saved.repoName,
        ref: saved.commitSha,
        payload: {
          simulatedDemo: true,
          analysisId: saved.id,
          failureCategory: saved.failureCategory,
          severity: saved.severity,
          matchStrength: saved.matchStrength,
          summary: saved.summary,
          releaseDecision: 'BLOCKED_BY_POLICY_GATE'
        }
      });

      res.status(201).json({
        simulated: true,
        regression: {
          expected: 'temperature <= 0',
          introduced: 'temperature < 0',
          impact: 'Alert missed at exactly 0C'
        },
        releaseGate: {
          decision: 'BLOCKED',
          reason: `Deterministic policy gate blocked release due to ${saved.failureCategory} (${saved.severity})`
        },
        analysis: saved,
        awsArchive: s3Archive
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export const demoRouter = createDemoRouter();
