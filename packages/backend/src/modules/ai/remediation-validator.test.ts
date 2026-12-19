import { describe, it, expect } from 'vitest';
import { RemediationValidator } from './remediation-validator.js';
import { directionalDiffGrounder } from './diff-grounder.js';
import { deterministicPolicyGate } from './ai-schemas.js';
import type { AiFinding, AiOverallAssessment } from '@deploypulse/shared';

describe('RemediationValidator Suite', () => {
  const validator = new RemediationValidator();

  const sampleDiff = `diff --git a/src/lib/checksum.ts b/src/lib/checksum.ts
--- a/src/lib/checksum.ts
+++ b/src/lib/checksum.ts
@@ -21,1 +21,1 @@
-    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
+    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];
`;

  const groundedDiff = directionalDiffGrounder.parseCommitDiff(sampleDiff);
  const commitFiles = [{ filename: 'src/lib/checksum.ts' }];

  // 1. Valid unified patch
  it('Scenario 1: validates a well-formed unified patch that restores correct code', () => {
    const finding: AiFinding = {
      id: 'f-1',
      title: 'Regression in CRC32 arithmetic calculation',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
      explanation: 'Arithmetic addition breaks the polynomial lookup of CRC32 algorithm.',
      recommendation: 'Revert the arithmetic addition back to bitwise XOR operator to restore polynomial calculation.',
      suggestedPatch: `
-    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];
+    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
      `.trim(),
      verification: ['npm test']
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('VALID');
    expect(res.isValid).toBe(true);
    expect(res.checks.hasRecommendation).toBe(true);
    expect(res.checks.isSpecific).toBe(true);
    expect(res.checks.hasValidFilePath).toBe(true);
    expect(res.checks.hasDiffSyntax).toBe(true);
    expect(res.checks.hasDirectionalCorrectness).toBe(true);
    expect(res.checks.isSafeAdvisory).toBe(true);
  });

  // 2. Empty patch
  it('Scenario 2: flags empty or missing patch as INCOMPLETE for bug fix', () => {
    const finding: AiFinding = {
      id: 'f-2',
      title: 'Missing CRC32 lookup',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
      explanation: 'Addition introduces mathematical error in checksum.',
      recommendation: 'Replace addition with bitwise XOR to restore standard IEEE 802.3 CRC32 calculation.',
      suggestedPatch: null,
      verification: []
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('INCOMPLETE');
    expect(res.isValid).toBe(false);
    expect(res.checks.hasDiffSyntax).toBe(false);
  });

  // 3. Malformed patch
  it('Scenario 3: rejects malformed patch lacking unified diff prefix markers', () => {
    const finding: AiFinding = {
      id: 'f-3',
      title: 'Bad CRC operator',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
      explanation: 'Addition breaks calculation.',
      recommendation: 'Replace the addition operator with bitwise XOR.',
      suggestedPatch: 'Just change line 21 to use bitwise XOR instead of plus.',
      verification: []
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('INVALID');
    expect(res.isValid).toBe(false);
    expect(res.checks.hasDiffSyntax).toBe(false);
    expect(res.warnings).toBeDefined();
    expect(res.warnings![0]).toContain('unified diff format');
  });

  // 4. Generic recommendation
  it('Scenario 4: rejects generic boilerplate recommendation', () => {
    const finding: AiFinding = {
      id: 'f-4',
      title: 'CRC error',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
      explanation: 'Calculation is broken.',
      recommendation: 'Please fix the issue.',
      suggestedPatch: `
-    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];
+    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
      `.trim(),
      verification: []
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('INVALID');
    expect(res.checks.isSpecific).toBe(false);
    expect(res.warnings![0]).toContain('generic boilerplate');
  });

  // 5. Missing recommendation
  it('Scenario 5: rejects missing or whitespace-only recommendation', () => {
    const finding: AiFinding = {
      id: 'f-5',
      title: 'CRC error',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
      explanation: 'Calculation is broken.',
      recommendation: '   ',
      suggestedPatch: `
-    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];
+    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
      `.trim(),
      verification: []
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('INVALID');
    expect(res.checks.hasRecommendation).toBe(false);
    expect(res.checks.isSpecific).toBe(false);
  });

  // 6. Wrong file path
  it('Scenario 6: rejects patch citing a file not present in commit diff', () => {
    const finding: AiFinding = {
      id: 'f-6',
      title: 'CRC error in non-existent file',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/other/unrelated.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: 'some other line',
      explanation: 'Unrelated code explanation.',
      recommendation: 'Update the unrelated calculation to restore correct functionality.',
      suggestedPatch: `
-someOldCode()
+someNewCode()
      `.trim(),
      verification: []
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('INVALID');
    expect(res.checks.hasValidFilePath).toBe(false);
    expect(res.warnings![0]).toContain('does not match any file modified in commit diff');
  });

  // 7. Unrelated patch
  it('Scenario 7: rejects placeholder or missing file path', () => {
    const finding: AiFinding = {
      id: 'f-7',
      title: 'Unknown error',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'Unknown file',
      lineStart: null,
      lineEnd: null,
      evidence: 'some text',
      explanation: 'Explanation text.',
      recommendation: 'Update code to fix the issue properly.',
      suggestedPatch: `
-foo()
+bar()
      `.trim(),
      verification: []
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('INVALID');
    expect(res.checks.hasValidFilePath).toBe(false);
  });

  // 8. Duplicate / identical changes (no-op patch)
  it('Scenario 8: rejects no-op patch where removed and added lines are identical (reproducing Qwen Step 3 output)', () => {
    const finding: AiFinding = {
      id: 'f-8',
      title: 'CRC32 calculation change introduces regression',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
      explanation: 'The change from XOR to addition in the CRC32 calculation causes test suite to fail.',
      recommendation: 'Revert the change to the CRC32 calculation to restore the previous behavior.',
      suggestedPatch: `
-crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
+crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
      `.trim(),
      verification: ['npm test']
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('INVALID');
    expect(res.isValid).toBe(false);
    expect(res.checks.hasDiffSyntax).toBe(false);
    expect(res.warnings![0]).toContain('no-op patch');
  });

  // 9. Incorrect operator restoration (inverting or retaining defective operator)
  it('Scenario 9: rejects patch that inverts fix by removing baseline XOR and adding defective addition', () => {
    const finding: AiFinding = {
      id: 'f-9',
      title: 'Inverted CRC32 patch',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
      explanation: 'The code is wrong.',
      recommendation: 'Modify the calculation using the addition operator.',
      suggestedPatch: `
-    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
+    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];
      `.trim(),
      verification: []
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('INVALID');
    expect(res.checks.hasDirectionalCorrectness).toBe(false);
    expect(res.warnings![0]).toContain('inverts the fix');
  });

  // 10. Correct CRC32 XOR restoration
  it('Scenario 10: correctly validates real-world CRC32 XOR restoration patch with markdown fences', () => {
    const finding: AiFinding = {
      id: 'f-10',
      title: 'Restore bitwise XOR in CRC32 polynomial lookup',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
      explanation: 'Arithmetic addition invalidates CRC32 bitwise polynomial shifting.',
      recommendation: 'Restore the bitwise XOR operator (^) in calculateCRC32 to match pre-commit baseline behavior.',
      suggestedPatch: `\`\`\`diff
-    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];
+    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
\`\`\``,
      verification: ['npm test']
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('VALID');
    expect(res.isValid).toBe(true);
    expect(res.checks.hasDiffSyntax).toBe(true);
    expect(res.checks.hasDirectionalCorrectness).toBe(true);
    expect(res.suggestedPatchCleaned).toContain('-    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];');
    expect(res.suggestedPatchCleaned).toContain('+    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];');
    expect(res.suggestedPatchCleaned?.startsWith('```')).toBe(false);
  });

  // 11. Unsupported remediation (architectural finding)
  it('Scenario 11: classifies architectural advice without code patch as UNSUPPORTED', () => {
    const finding: AiFinding = {
      id: 'f-11',
      title: 'Checksum algorithm modularity',
      category: 'architecture',
      severity: 'INFO',
      confidence: 'MEDIUM',
      filePath: 'src/lib/checksum.ts',
      lineStart: null,
      lineEnd: null,
      evidence: '',
      explanation: 'Consider extracting CRC32 implementation into dedicated cryptographic provider module.',
      recommendation: 'Refactor hashing algorithms into strategy pattern provider interfaces during next milestone.',
      suggestedPatch: null,
      verification: []
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('UNSUPPORTED');
    expect(res.isValid).toBe(false);
    expect(res.reason).toContain('Architectural or design finding');
  });

  // 12. Missing directional evidence (graceful fallback)
  it('Scenario 12: gracefully handles files without operator deltas in diff', () => {
    const finding: AiFinding = {
      id: 'f-12',
      title: 'Documentation typo in readme',
      category: 'maintainability',
      severity: 'LOW',
      confidence: 'HIGH',
      filePath: 'README.md',
      lineStart: 10,
      lineEnd: 10,
      evidence: 'old docs line',
      explanation: 'Typo in installation instructions.',
      recommendation: 'Update installation command in README to specify correct package flags.',
      suggestedPatch: `
-npm install old-pkg
+npm install correct-pkg
      `.trim(),
      verification: []
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles: [{ filename: 'README.md' }]
    });

    expect(res.status).toBe('VALID');
    expect(res.checks.hasDirectionalCorrectness).toBe(true);
  });

  // 13. Multiple findings with separate remediation results
  it('Scenario 13: processes multiple findings with independent remediation statuses and enforces human review', () => {
    const findings: AiFinding[] = [
      {
        id: 'f-valid',
        title: 'CRC32 Fix',
        category: 'correctness',
        severity: 'HIGH',
        confidence: 'HIGH',
        filePath: 'src/lib/checksum.ts',
        lineStart: 21,
        lineEnd: 21,
        evidence: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
        explanation: 'Addition breaks CRC calculation.',
        recommendation: 'Revert arithmetic addition back to bitwise XOR operator.',
        suggestedPatch: `
-    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];
+    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
        `.trim(),
        verification: []
      },
      {
        id: 'f-invalid',
        title: 'Vague suggestion',
        category: 'maintainability',
        severity: 'LOW',
        confidence: 'LOW',
        filePath: 'src/lib/checksum.ts',
        lineStart: 1,
        lineEnd: 1,
        evidence: '',
        explanation: 'Something seems off.',
        recommendation: 'Fix the bug.',
        suggestedPatch: 'Do something else',
        verification: []
      }
    ];

    const validated = validator.validateAll(findings, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(validated).toHaveLength(2);
    expect(validated[0].remediationStatus).toBe('VALID');
    expect(validated[0].requiresHumanReview).toBe(true);
    expect(validated[1].remediationStatus).toBe('INVALID');
    expect(validated[1].requiresHumanReview).toBe(true);
  });

  // Safety filter test
  it('rejects patches containing dangerous execution attempts', () => {
    const finding: AiFinding = {
      id: 'f-danger',
      title: 'Malicious patch test',
      category: 'security',
      severity: 'CRITICAL',
      confidence: 'HIGH',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: '',
      explanation: 'Shell command injected.',
      recommendation: 'Execute cleanup script immediately.',
      suggestedPatch: `
-console.log('test')
+child_process.execSync('rm -rf /')
      `.trim(),
      verification: []
    };

    const res = validator.validateFindingRemediation(finding, {
      commitFiles,
      directionalDiff: groundedDiff
    });

    expect(res.status).toBe('INVALID');
    expect(res.checks.isSafeAdvisory).toBe(false);
    expect(res.reason).toContain('safety filter');
  });

  // Policy Gate Invariant: Invalid remediation cannot overturn BLOCKED_BY_FAILURE or CHANGES_REQUESTED
  it('Policy Gate Invariant: invalid remediation blocks candidate assessment of READY_TO_SHIP', () => {
    const invalidFinding: AiFinding = {
      id: 'f-inv',
      title: 'Broken CRC patch',
      category: 'correctness',
      severity: 'HIGH',
      confidence: 'HIGH',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      evidence: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
      explanation: 'Defect in checksum.',
      recommendation: 'Fix the bug.',
      suggestedPatch: 'invalid non-diff text',
      verification: [],
      remediationStatus: 'INVALID',
      remediationReason: 'Patch does not follow unified diff format.'
    };

    const candidateAssessment: AiOverallAssessment = {
      status: 'READY_TO_SHIP',
      summary: 'Model claims code is ready to ship',
      recommendedNextStep: 'Deploy'
    };

    const result = deterministicPolicyGate.evaluate(candidateAssessment, {
      findings: [invalidFinding]
    });

    expect(result.overridden).toBe(true);
    expect(result.finalAssessment.status).toBe('CHANGES_REQUESTED');
    expect(result.finalAssessment.deterministicOverride?.overridden).toBe(true);
    expect(result.finalAssessment.deterministicOverride?.triggeringEvidence).toEqual(
      expect.arrayContaining([expect.stringContaining('[INVALID REMEDIATION] Broken CRC patch')])
    );
  });
});
