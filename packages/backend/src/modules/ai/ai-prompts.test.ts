import { describe, it, expect } from 'vitest';
import { buildCommitPrompt, AI_SYSTEM_PROMPT } from './ai-prompts.js';
import type { SanitizedDiffResult } from './ai.sanitizer.js';
import type { StoredAnalysisRecord } from '../../database/repositories/analysis.repository.js';

describe('Phase 12.6 Step 3 — Evidence-Grounded Prompt Directives', () => {
  const baseDiff: SanitizedDiffResult = {
    files: [
      {
        filename: 'src/lib/checksum.ts',
        status: 'modified',
        additions: 1,
        deletions: 1,
        patch: `@@ -21,7 +21,7 @@ const crcTable = makeCRCTable();
 export function calculateCRC32(data: Uint8Array): string {
   let crc = 0 ^ -1;
   for (let i = 0; i < data.length; i++) {
-    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
+    crc = (crc >>> 8) ^ crcTable[(crc + data[i]) & 0xff];
   }
   crc = (crc ^ -1) >>> 0;
   return crc.toString(16).padStart(8, "0");`
      }
    ],
    totalFilesIncluded: 1,
    totalFilesOmitted: 0,
    totalBytes: 369,
    redactedTokensCount: 0,
    isTruncated: false
  };

  it('AI_SYSTEM_PROMPT contains explicit directional reasoning and anti-inversion rules', () => {
    expect(AI_SYSTEM_PROMPT).toContain('DIRECTIONAL CODE INTEGRITY (DO NOT INVERT)');
    expect(AI_SYSTEM_PROMPT).toContain("Lines marked '-' or labeled under \"PREVIOUS CODE (Baseline before this commit)\" represent the pre-existing working implementation");
    expect(AI_SYSTEM_PROMPT).toContain("Lines marked '+' or labeled under \"INTRODUCED CODE (New code added by this commit)\" represent the new implementation");
    expect(AI_SYSTEM_PROMPT).toContain('NEVER describe removed code as newly introduced');
    expect(AI_SYSTEM_PROMPT).toContain('NEVER describe introduced code as the previous implementation');
    expect(AI_SYSTEM_PROMPT).toContain('GROUNDING IN VERIFIED CI PIPELINE EVIDENCE');
  });

  it('builds directional evidence separating previous code, introduced code, and exact operator change', () => {
    const prompt = buildCommitPrompt({
      repoOwner: 'YashwanthNavari',
      repoName: 'testingfile',
      commitSha: '9a224ed32d6132c85107d494a34f9582f8c79f73',
      parentSha: 'e0408dccfcaeadaa57b17fd4ce3ab3b24d035a17',
      branch: 'deploypulse/manual-ai-test',
      commitMessage: 'test: introduce controlled CRC32 regression',
      authorName: 'yashwanth reddy',
      commitTimestamp: '2026-10-31T10:34:55Z',
      sanitizedDiff: baseDiff,
      ciStatus: 'FAILURE'
    });

    // Verify directional breakdown
    expect(prompt).toContain('-- Directional Code Analysis for src/lib/checksum.ts --');
    expect(prompt).toContain('PREVIOUS CODE (Baseline before this commit — lines marked \'-\' in git patch):');
    expect(prompt).toContain('crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];');
    expect(prompt).toContain('INTRODUCED CODE (New code added by this commit — lines marked \'+\' in git patch):');
    expect(prompt).toContain('crc = (crc >>> 8) ^ crcTable[(crc + data[i]) & 0xff];');
    expect(prompt).toContain('EXACT OPERATOR CHANGE:');
    expect(prompt).toContain('Bitwise XOR (^) replaced by Arithmetic addition (+).');
  });

  it('injects verified CI FAILURE telemetry and exact runner assertion logs', () => {
    const mockCiDiag: StoredAnalysisRecord[] = [
      {
        id: 'an_test_1',
        repo_owner: 'YashwanthNavari',
        repo_name: 'testingfile',
        run_id: 41202826295,
        job_id: 124541870378,
        workflow_name: 'CI',
        branch: 'deploypulse/manual-ai-test',
        commit_sha: '9a224ed32d6132c85107d494a34f9582f8c79f73',
        job_name: 'build-and-test',
        failure_category: 'TEST_FAILURE',
        severity: 'HIGH',
        match_strength: 'MEDIUM',
        summary: 'Automated test suite execution failed during job "build-and-test".',
        evidence_json: JSON.stringify([
          {
            lineNumber: 881,
            content: "AssertionError: expected '81e9b7de' to be 'feb118af'",
            matchedPattern: 'Test Assertion Failure',
            ruleId: 'TEST_ASSERTION_ERROR'
          }
        ]),
        recommendations_json: JSON.stringify(['Fix the test']),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        is_log_truncated: 0,
        html_url: 'https://github.com'
      }
    ];

    const prompt = buildCommitPrompt({
      repoOwner: 'YashwanthNavari',
      repoName: 'testingfile',
      commitSha: '9a224ed32d6132c85107d494a34f9582f8c79f73',
      parentSha: 'e0408dccfcaeadaa57b17fd4ce3ab3b24d035a17',
      branch: 'deploypulse/manual-ai-test',
      commitMessage: 'test: regression',
      authorName: 'yashwanth reddy',
      commitTimestamp: '2026-10-31T10:34:55Z',
      sanitizedDiff: baseDiff,
      ciDiagnostics: mockCiDiag,
      workflowName: 'CI',
      ciStatus: 'FAILURE'
    });

    expect(prompt).toContain('CI Status: FAILURE (VERIFIED RUNNER FAILURE)');
    expect(prompt).toContain('Workflow: CI');
    expect(prompt).toContain('Failure Category: TEST_FAILURE');
    expect(prompt).toContain("Log Evidence: AssertionError: expected '81e9b7de' to be 'feb118af'");
    expect(prompt).toContain('GROUNDING NOTE: The runner log evidence above proves that code introduced in this commit caused an automated test failure at runtime.');
  });

  it('handles CI SUCCESS, UNKNOWN, NOT_CONFIGURED, and NO_WORKFLOW contexts correctly', () => {
    const pSuccess = buildCommitPrompt({
      repoOwner: 'org',
      repoName: 'repo',
      commitSha: 'sha1',
      parentSha: null,
      branch: 'main',
      commitMessage: 'msg',
      authorName: 'auth',
      commitTimestamp: 'date',
      sanitizedDiff: baseDiff,
      ciStatus: 'SUCCESS'
    });
    expect(pSuccess).toContain('CI Status: SUCCESS');
    expect(pSuccess).toContain('All automated CI workflow checks passed successfully for this commit.');

    const pNoWorkflow = buildCommitPrompt({
      repoOwner: 'org',
      repoName: 'repo',
      commitSha: 'sha1',
      parentSha: null,
      branch: 'main',
      commitMessage: 'msg',
      authorName: 'auth',
      commitTimestamp: 'date',
      sanitizedDiff: baseDiff,
      ciStatus: 'NO_WORKFLOW'
    });
    expect(pNoWorkflow).toContain('CI Status: NO_WORKFLOW');
    expect(pNoWorkflow).toContain('No automated CI workflow run available for this commit. Rely strictly on static code review of the diff; do NOT assume CI passed or failed.');

    const pUnknown = buildCommitPrompt({
      repoOwner: 'org',
      repoName: 'repo',
      commitSha: 'sha1',
      parentSha: null,
      branch: 'main',
      commitMessage: 'msg',
      authorName: 'auth',
      commitTimestamp: 'date',
      sanitizedDiff: baseDiff,
      ciStatus: 'UNKNOWN'
    });
    expect(pUnknown).toContain('CI Status: UNKNOWN');
    expect(pUnknown).toContain('do NOT assume CI passed or failed.');
  });

  it('handles missing or malformed patches gracefully without crashing', () => {
    const malformedDiff: SanitizedDiffResult = {
      files: [
        {
          filename: 'assets/logo.png',
          status: 'modified',
          additions: 0,
          deletions: 0,
          patch: '' // Binary or empty patch
        },
        {
          filename: 'src/bad.ts',
          status: 'modified',
          additions: 1,
          deletions: 1,
          patch: 'Corrupted text that is not a valid hunk @@ -abc @@'
        }
      ],
      totalFilesIncluded: 2,
      totalFilesOmitted: 0,
      totalBytes: 50,
      redactedTokensCount: 0,
      isTruncated: false
    };

    const prompt = buildCommitPrompt({
      repoOwner: 'org',
      repoName: 'repo',
      commitSha: 'sha2',
      parentSha: null,
      branch: 'main',
      commitMessage: 'msg',
      authorName: 'auth',
      commitTimestamp: 'date',
      sanitizedDiff: malformedDiff,
      ciStatus: 'NO_WORKFLOW'
    });

    expect(prompt).toContain('(Binary file or empty diff)');
    expect(prompt).toContain('src/bad.ts');
  });
});
