import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../../database/migrations.js';
import { AiRepository } from '../../database/repositories/ai.repository.js';
import { AiSchemaValidator, DeterministicPolicyGate } from './ai-schemas.js';
import type { AiOverallAssessment, AiCommitAnalysis } from '@deploypulse/shared';

describe('AiSchemaValidator', () => {
  const validator = new AiSchemaValidator();

  it('parses clean JSON directly', () => {
    const raw = JSON.stringify({
      commitSummary: { title: 'Test commit', description: 'Test desc', filesChanged: 1, changeType: ['bug_fix'] }
    });
    const parsed = validator.parseRawResponse(raw);
    expect(parsed.commitSummary.title).toBe('Test commit');
  });

  it('strips markdown code fences if wrapped in ```json', () => {
    const raw = '```json\n{"commitSummary": {"title": "Wrapped in markdown"}}\n```';
    const parsed = validator.parseRawResponse(raw);
    expect(parsed.commitSummary.title).toBe('Wrapped in markdown');
  });

  it('extracts JSON slice when surrounded by extraneous model preamble', () => {
    const raw = 'Here is the requested review:\n\n{"commitSummary": {"title": "Preamble test"}}\n\nHope this helps!';
    const parsed = validator.parseRawResponse(raw);
    expect(parsed.commitSummary.title).toBe('Preamble test');
  });

  it('validates and normalizes missing fields and maps categories accurately', () => {
    const raw = {
      findings: [
        {
          title: 'SQL injection possibility',
          category: 'SECURITY',
          severity: 'HIGH',
          evidence: 'SELECT * FROM users'
        },
        {
          title: 'Unused variable',
          category: 'CODE_QUALITY',
          severity: 'LOW',
          evidence: 'const unused = 1;'
        }
      ]
    };

    const normalized = validator.validateAndNormalize(raw, {
      commitMessage: 'Default message\nSecond line',
      filesChangedCount: 3
    });

    expect(normalized.commitSummary.title).toBe('Default message');
    expect(normalized.findings).toHaveLength(2);
    expect(normalized.findings[0].category).toBe('security');
    expect(normalized.findings[0].severity).toBe('HIGH');
    expect(normalized.findings[1].category).toBe('maintainability');
    expect(normalized.finalAssessment.status).toBe('CHANGES_REQUESTED');
  });
});

describe('Phase 12.6 Step 1 — Deterministic Policy Gate', () => {
  const gate = new DeterministicPolicyGate();

  // Test 1: CI FAILURE + model READY_TO_SHIP → CHANGES_REQUESTED
  it('overrides READY_TO_SHIP to CHANGES_REQUESTED when CI status is FAILURE', () => {
    const candidate: AiOverallAssessment = {
      status: 'READY_TO_SHIP',
      summary: 'Model claims everything is fine.',
      recommendedNextStep: 'Proceed to deploy.'
    };

    const result = gate.evaluate(candidate, {
      ciStatus: 'FAILURE',
      ciWorkflowName: 'CI',
      ciRunId: 41202826295
    });

    expect(result.overridden).toBe(true);
    expect(result.finalAssessment.status).toBe('CHANGES_REQUESTED');
    expect(result.finalAssessment.summary).toContain('[DETERMINISTIC POLICY OVERRIDE: CHANGES_REQUESTED]');
    expect(result.finalAssessment.summary).toContain('Automated CI pipeline reported FAILURE');
    expect(result.finalAssessment.summary).toContain('Original Model Summary: Model claims everything is fine.');
    expect(result.policyReason).toBeDefined();
    expect(result.triggeringEvidence).toContain('CI Pipeline Status: FAILURE');
    expect(result.triggeringEvidence).toContain('Workflow: CI');
    expect(result.triggeringEvidence).toContain('Run ID: 41202826295');
  });

  // Test 2: CI FAILURE + model CHANGES_REQUESTED → remains CHANGES_REQUESTED
  it('preserves CHANGES_REQUESTED without override when model already requested changes', () => {
    const candidate: AiOverallAssessment = {
      status: 'CHANGES_REQUESTED',
      summary: 'Critical defect detected in calculateCRC32.',
      recommendedNextStep: 'Restore bitwise XOR.'
    };

    const result = gate.evaluate(candidate, {
      ciStatus: 'FAILURE',
      ciWorkflowName: 'CI',
      ciRunId: 41202826295
    });

    expect(result.overridden).toBe(false);
    expect(result.finalAssessment.status).toBe('CHANGES_REQUESTED');
    expect(result.finalAssessment.summary).toBe('Critical defect detected in calculateCRC32.');
    expect(result.finalAssessment.deterministicOverride).toBeUndefined();
  });

  // Test 3: CI SUCCESS + model READY_TO_SHIP → remains READY_TO_SHIP if no other blocking evidence exists
  it('allows READY_TO_SHIP when CI status is SUCCESS and no blocking diagnostics exist', () => {
    const candidate: AiOverallAssessment = {
      status: 'READY_TO_SHIP',
      summary: 'All checks clean.',
      recommendedNextStep: 'Safe to merge.'
    };

    const result = gate.evaluate(candidate, {
      ciStatus: 'SUCCESS',
      ciWorkflowName: 'CI',
      ciRunId: 9999999,
      deterministicDiagnostics: []
    });

    expect(result.overridden).toBe(false);
    expect(result.finalAssessment.status).toBe('READY_TO_SHIP');
    expect(result.finalAssessment.summary).toBe('All checks clean.');
  });

  // Test 4: CI UNKNOWN / NO_WORKFLOW + no blocking evidence → no automatic override
  it('does not automatically override READY_TO_SHIP when CI is UNKNOWN or NO_WORKFLOW without blocking diagnostics', () => {
    const candidate: AiOverallAssessment = {
      status: 'READY_TO_SHIP',
      summary: 'Clean code changes.',
      recommendedNextStep: 'Proceed.'
    };

    const result1 = gate.evaluate(candidate, {
      ciStatus: 'NO_WORKFLOW'
    });
    expect(result1.overridden).toBe(false);
    expect(result1.finalAssessment.status).toBe('READY_TO_SHIP');

    const result2 = gate.evaluate(candidate, {
      ciStatus: 'UNKNOWN_OR_NOT_CONFIGURED' as any
    });
    expect(result2.overridden).toBe(false);
    expect(result2.finalAssessment.status).toBe('READY_TO_SHIP');
  });

  // Test 5: HIGH deterministic test failure + READY_TO_SHIP → CHANGES_REQUESTED
  it('overrides READY_TO_SHIP to CHANGES_REQUESTED when a HIGH deterministic test failure is established', () => {
    const candidate: AiOverallAssessment = {
      status: 'READY_TO_SHIP',
      summary: 'Model approved without noticing test failure.'
    };

    const result = gate.evaluate(candidate, {
      ciStatus: 'NO_WORKFLOW',
      deterministicDiagnostics: [
        {
          failure_category: 'TEST_FAILURE',
          severity: 'HIGH',
          summary: 'AssertionError: expected feb118af but received 81e9b7de'
        }
      ]
    });

    expect(result.overridden).toBe(true);
    expect(result.finalAssessment.status).toBe('CHANGES_REQUESTED');
    expect(result.triggeringEvidence).toContain('[HIGH] TEST_FAILURE: AssertionError: expected feb118af but received 81e9b7de');
    expect(result.policyReason).toContain('Established HIGH failure (TEST_FAILURE)');
  });

  // Test 6: CRITICAL deterministic test failure + READY_TO_SHIP → CHANGES_REQUESTED
  it('overrides READY_TO_SHIP to CHANGES_REQUESTED when a CRITICAL deterministic failure is established', () => {
    const candidate: AiOverallAssessment = {
      status: 'READY_TO_SHIP',
      summary: 'Model gave thumbs up.'
    };

    const result = gate.evaluate(candidate, {
      deterministicDiagnostics: [
        {
          failure_category: 'BUILD_FAILURE',
          severity: 'CRITICAL',
          summary: 'Fatal compilation error: unexpected token'
        }
      ]
    });

    expect(result.overridden).toBe(true);
    expect(result.finalAssessment.status).toBe('CHANGES_REQUESTED');
    expect(result.policyReason).toContain('Established CRITICAL failure (BUILD_FAILURE)');
  });

  // Test 7: Preserve original model assessment in audit record
  it('preserves the original model assessment and fields separately for auditability', () => {
    const candidate: AiOverallAssessment = {
      status: 'READY_TO_SHIP',
      summary: 'Original model reasoning text.',
      recommendedNextStep: 'Merge immediately.'
    };

    const result = gate.evaluate(candidate, {
      ciStatus: 'FAILURE'
    });

    expect(result.overridden).toBe(true);
    expect(result.originalAssessment.status).toBe('READY_TO_SHIP');
    expect(result.originalAssessment.summary).toBe('Original model reasoning text.');
    expect(result.finalAssessment.deterministicOverride).toBeDefined();
    expect(result.finalAssessment.deterministicOverride?.originalStatus).toBe('READY_TO_SHIP');
    expect(result.finalAssessment.deterministicOverride?.originalSummary).toBe('Original model reasoning text.');
    expect(result.finalAssessment.deterministicOverride?.policyReason).toBeDefined();
    expect(result.finalAssessment.deterministicOverride?.triggeringEvidence).toContain('CI Pipeline Status: FAILURE');
  });

  // Test 8: Verify retry and persistence paths cannot bypass the gate
  it('ensures saveCommitAnalysis in repository enforces policy gate if passed an invalid READY_TO_SHIP with CI FAILURE', () => {
    const db = new Database(':memory:');
    runMigrations(db);
    const testRepo = new AiRepository(() => db);

    const invalidAnalysis: AiCommitAnalysis = {
      id: 'ai_an_test_bypass',
      repoId: 100,
      repoOwner: 'testOrg',
      repoName: 'testRepo',
      commitSha: 'sha_test_bypass',
      parentSha: null,
      branch: 'main',
      commitMessage: 'feat: test bypass',
      authorName: 'Tester',
      commitTimestamp: new Date().toISOString(),
      modelName: 'qwen2.5-coder:3b',
      modelVersion: '1.0',
      lifecycleStage: 'CI_VERIFIED',
      commitSummary: { title: 'T', description: 'D', filesChanged: 1, changeType: ['bug_fix'] },
      functionalChanges: [],
      findings: [],
      architectureReview: { assessment: 'A', concerns: [] },
      ciStatus: 'FAILURE',
      ciWorkflowName: 'CI',
      ciRunId: 12345,
      deploymentStatus: 'UNKNOWN_OR_NOT_CONFIGURED',
      finalAssessment: {
        status: 'READY_TO_SHIP',
        summary: 'Model incorrectly says ready to ship.'
      },
      limitations: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Save through repository
    testRepo.saveCommitAnalysis(invalidAnalysis);

    // Retrieve from database
    const saved = testRepo.getAnalysisById('ai_an_test_bypass');
    expect(saved).not.toBeNull();
    // The policy gate must have clamped the persisted record to CHANGES_REQUESTED
    expect(saved!.finalAssessment.status).toBe('CHANGES_REQUESTED');
    expect(saved!.finalAssessment.deterministicOverride?.overridden).toBe(true);
    expect(saved!.finalAssessment.deterministicOverride?.originalStatus).toBe('READY_TO_SHIP');

    db.close();
  });
});
