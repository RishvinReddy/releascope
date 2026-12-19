import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { codeStudioValidator } from './code-studio.validator.service.js';
import { scrubSecrets } from './code-studio.ai.service.js';
import { codeStudioRepository } from './code-studio.repository.js';
import { initDatabase, closeDatabase } from '../../database/database.js';

describe('Code Studio Backend Test Suite', () => {
  beforeEach(() => {
    initDatabase(':memory:');
  });

  afterEach(() => {
    closeDatabase();
  });

  describe('Static Validator Service (In-Memory AST & Syntax Checks)', () => {
    it('validates correct TypeScript syntax without diagnostics', () => {
      const tsCode = `
        export interface CalculationResult {
          sum: number;
          status: 'SUCCESS' | 'ERROR';
        }

        export function calculateSum(a: number, b: number): CalculationResult {
          return { sum: a + b, status: 'SUCCESS' };
        }
      `;

      const report = codeStudioValidator.validateFile('src/calc.ts', tsCode);
      expect(report.overallStatus).toBe('PASS');
      expect(report.checks.length).toBeGreaterThan(0);
      expect(report.checks[0].status).toBe('PASS');
      expect(report.checks[0].checkName).toContain('TypeScript In-Memory AST Parse');
    });

    it('catches TypeScript syntax diagnostics with line and column numbers', () => {
      const brokenTsCode = `
        export function brokenFunction( {
          const x = 123;
          return x
      `;

      const report = codeStudioValidator.validateFile('src/broken.ts', brokenTsCode);
      expect(report.overallStatus).toBe('FAIL');
      const tsCheck = report.checks.find((c) => c.category === 'SYNTAX');
      expect(tsCheck).toBeDefined();
      expect(tsCheck?.status).toBe('FAIL');
      expect(tsCheck?.line).toBeDefined();
    });

    it('validates valid JSON configurations', () => {
      const jsonContent = JSON.stringify({ name: 'deploypulse', version: '1.0.0', private: true }, null, 2);
      const report = codeStudioValidator.validateFile('package.json', jsonContent);
      expect(report.overallStatus).toBe('PASS');
      expect(report.checks[0].category).toBe('SCHEMA');
    });

    it('catches invalid JSON formatting and locates syntax error', () => {
      const brokenJson = '{\n  "name": "deploypulse",\n  "version": 1.0.0\n}'; // unquoted version
      const report = codeStudioValidator.validateFile('broken.json', brokenJson);
      expect(report.overallStatus).toBe('FAIL');
      expect(report.checks[0].status).toBe('FAIL');
      expect(report.checks[0].line).toBe(3);
    });

    it('flags illegal tab characters in YAML files', () => {
      const yamlWithTab = 'name: CI\non:\n\tpush:\n\t\tbranches: [main]';
      const report = codeStudioValidator.validateFile('.github/workflows/ci.yml', yamlWithTab);
      expect(report.overallStatus).toBe('FAIL');
      expect(report.checks[0].message).toContain('tab characters');
    });

    it('verifies GNU unified diff integrity and hunk structure', () => {
      const validDiff = `--- a/src/index.ts
+++ b/src/index.ts
@@ -1,3 +1,3 @@
-const port = 3000;
+const port = 3001;
 console.log(port);`;

      const check = codeStudioValidator.checkUnifiedDiff(validDiff);
      expect(check.status).toBe('PASS');

      const invalidDiff = 'just some plain text without diff markers';
      const failedCheck = codeStudioValidator.checkUnifiedDiff(invalidDiff);
      expect(failedCheck.status).toBe('FAIL');
    });

    it('verifies clean patch application against base content', () => {
      const original = 'const a = 1;\nconst b = 2;\n';
      const patch = `--- a/test.ts
+++ b/test.ts
@@ -1,2 +1,2 @@
 const a = 1;
-const b = 2;
+const b = 42;
`;

      const appCheck = codeStudioValidator.checkPatchApplication(original, patch);
      expect(appCheck.status).toBe('PASS');

      const conflictOriginal = 'const completelyDifferent = true;\n';
      const conflictCheck = codeStudioValidator.checkPatchApplication(conflictOriginal, patch);
      expect(conflictCheck.status).toBe('FAIL');
    });
  });

  describe('Secret Scrubber (Privacy & Token Isolation)', () => {
    it('redacts GitHub Personal Access Tokens from prompt serialization', () => {
      const rawPrompt = 'const token = "ghp_123456789012345678901234567890123456"; check(token);';
      const scrubbed = scrubSecrets(rawPrompt);
      expect(scrubbed).not.toContain('ghp_123456789012345678901234567890123456');
      expect(scrubbed).toContain('[REDACTED_SECRET]');
    });

    it('redacts AWS keys and Bearer authentication headers', () => {
      const raw = 'Authorization: Bearer my_secret_bearer_token_1234567890_abcdef\nAWS_KEY=AKIAIOSFODNN7EXAMPLE';
      const scrubbed = scrubSecrets(raw);
      expect(scrubbed).not.toContain('my_secret_bearer_token_1234567890_abcdef');
      expect(scrubbed).not.toContain('AKIAIOSFODNN7EXAMPLE');
      expect(scrubbed).toContain('[REDACTED_SECRET]');
    });
  });

  describe('Code Studio SQLite Repository & Persistence Layer', () => {
    it('creates, touches, and retrieves isolated code workspaces', () => {
      const workspace = {
        id: 'ws_101_main',
        repo_id: 101,
        repo_owner: 'DeployPulseOrg',
        repo_name: 'core-service',
        branch_name: 'main',
        base_commit_sha: 'commit_abc123',
        title: 'DeployPulseOrg/core-service (main)',
        is_active: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      codeStudioRepository.createWorkspace(workspace);
      const found = codeStudioRepository.findWorkspaceById('ws_101_main');
      expect(found).not.toBeNull();
      expect(found?.repo_name).toBe('core-service');
      expect(found?.branch_name).toBe('main');

      const byRepo = codeStudioRepository.findWorkspaceByRepoBranch(101, 'main');
      expect(byRepo?.id).toBe('ws_101_main');
    });

    it('manages workspace baseline files and local working copy modifications', () => {
      const workspaceId = 'ws_test_files';
      codeStudioRepository.createWorkspace({
        id: workspaceId,
        repo_id: 202,
        repo_owner: 'TestOrg',
        repo_name: 'sample-repo',
        branch_name: 'dev',
        base_commit_sha: 'base_sha_1',
        title: 'Workspace',
        is_active: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

      // 1. Save baseline
      codeStudioRepository.upsertWorkspaceFile({
        id: 'file_1',
        workspace_id: workspaceId,
        file_path: 'src/main.ts',
        blob_sha: 'blob_sha_123',
        file_size: 45,
        encoding: 'utf-8',
        baseline_content: 'console.log("original baseline");',
        created_at: new Date().toISOString()
      });

      const baseline = codeStudioRepository.getWorkspaceFile(workspaceId, 'src/main.ts');
      expect(baseline?.baseline_content).toBe('console.log("original baseline");');

      // 2. Save working copy modification
      codeStudioRepository.upsertWorkspaceChange({
        id: 'chg_1',
        workspace_id: workspaceId,
        file_path: 'src/main.ts',
        change_type: 'MODIFIED',
        working_content: 'console.log("local modification");',
        diff_text: '--- a/src/main.ts\n+++ b/src/main.ts',
        is_staged: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

      const changes = codeStudioRepository.getWorkspaceChanges(workspaceId);
      expect(changes.length).toBe(1);
      expect(changes[0].working_content).toBe('console.log("local modification");');

      // 3. Revert: deletes change record
      codeStudioRepository.deleteWorkspaceChange(workspaceId, 'src/main.ts');
      const remainingChanges = codeStudioRepository.getWorkspaceChanges(workspaceId);
      expect(remainingChanges.length).toBe(0);

      // Baseline remains intact after revert
      const baselineAfterRevert = codeStudioRepository.getWorkspaceFile(workspaceId, 'src/main.ts');
      expect(baselineAfterRevert?.baseline_content).toBe('console.log("original baseline");');
    });

    it('records analysis sessions, findings, and patch lifecycle', () => {
      const workspaceId = 'ws_analysis_test';
      codeStudioRepository.createWorkspace({
        id: workspaceId,
        repo_id: 303,
        repo_owner: 'Org',
        repo_name: 'repo',
        branch_name: 'main',
        base_commit_sha: 'sha_3',
        title: 'Title',
        is_active: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

      // Save Analysis Session & Findings
      const sessionId = 'ses_001';
      codeStudioRepository.createAnalysisSession(sessionId, workspaceId, 'FILE', 'src/app.ts', 'Audit summary', 1);

      codeStudioRepository.saveAnalysisFindings([
        {
          id: 'fnd_1',
          session_id: sessionId,
          category: 'SECURITY',
          severity: 'HIGH',
          title: 'Unsanitized parameter',
          file_path: 'src/app.ts',
          line_start: 10,
          line_end: 12,
          evidence: 'app.get(req.query.path)',
          explanation: 'Potential path traversal',
          suggested_action: 'Sanitize path parameter',
          detection_source: 'STATIC_ANALYZER',
          created_at: new Date().toISOString()
        }
      ]);

      const findings = codeStudioRepository.getFindingsByWorkspace(workspaceId);
      expect(findings.length).toBe(1);
      expect(findings[0].category).toBe('SECURITY');
      expect(findings[0].severity).toBe('HIGH');

      // Save Patch Proposal
      const patchId = 'patch_001';
      codeStudioRepository.savePatchProposal({
        id: patchId,
        workspace_id: workspaceId,
        operation: 'FIX',
        target_file: 'src/app.ts',
        summary: 'Sanitize path parameter',
        explanation: 'Uses path.normalize and rejects parent traversal',
        original_content: 'original code',
        modified_content: 'modified code',
        patch_diff: '--- a/src/app.ts\n+++ b/src/app.ts',
        validation_status: 'VALID',
        validation_details: null,
        review_status: 'PENDING',
        rejection_reason: null,
        created_at: new Date().toISOString(),
        reviewed_at: null
      });

      const patch = codeStudioRepository.getPatchProposal(patchId);
      expect(patch).not.toBeNull();
      expect(patch?.review_status).toBe('PENDING');

      // Update Patch Review Status
      codeStudioRepository.updatePatchReview(patchId, 'ACCEPTED');
      const reviewed = codeStudioRepository.getPatchProposal(patchId);
      expect(reviewed?.review_status).toBe('ACCEPTED');
    });
  });
});

