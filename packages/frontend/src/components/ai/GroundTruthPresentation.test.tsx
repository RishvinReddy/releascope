import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AiCommitAnalysis, AiFinding } from '@deploypulse/shared';
import { CommitOverviewSection } from './CommitOverviewSection';
import { VerifiedCiEvidenceSection } from './VerifiedCiEvidenceSection';
import { DeterministicFindingsSection } from './DeterministicFindingsSection';
import { AiInterpretationSection } from './AiInterpretationSection';
import { DirectionalDiffSection } from './DirectionalDiffSection';
import { RemediationValidationSection } from './RemediationValidationSection';
import { FinalAssessmentSection } from './FinalAssessmentSection';

const mockDefectiveAnalysis: AiCommitAnalysis = {
  id: 'review-9a224ed',
  repoId: 1323851939,
  commitSha: '9a224ed32d6132c85107d494a34f9582f8c79f73',
  parentSha: null,
  repoOwner: 'YashwanthNavari',
  repoName: 'testingfile',
  branch: 'deploypulse/manual-ai-test',
  commitMessage: 'fix(checksum): update crc32 step calculation\n\nRefactor checksum step',
  commitTimestamp: '2026-10-31T08:00:00.000Z',
  authorName: 'Yashwanth Navari',
  modelName: 'qwen2.5-coder:3b',
  modelVersion: '3b-instruct-q4_K_M',
  createdAt: '2026-10-31T17:00:00.000Z',
  updatedAt: '2026-10-31T17:00:00.000Z',
  lifecycleStage: 'REVIEWED',
  ciStatus: 'FAILURE',
  ciWorkflowName: 'CI',
  ciRunId: 41202826295,
  ciJobFailuresCount: 1,
  deploymentStatus: 'UNKNOWN_OR_NOT_CONFIGURED',
  deploymentDetails: 'DEPLOYMENT STATUS UNKNOWN / NOT CONFIGURED: No active GitHub Deployment or target release environment registered for this commit.',
  commitSummary: {
    title: 'Defective CRC32 checksum calculation change',
    description: 'This commit mutates the bitwise XOR operator to addition in the CRC32 loop.',
    filesChanged: 1,
    changeType: ['bug_fix', 'refactor']
  },
  functionalChanges: [
    {
      area: 'Checksum Library',
      summary: 'Altered the inner CRC32 calculation table lookup formula.',
      impact: 'HIGH'
    }
  ],
  findings: [
    {
      id: 'F-001',
      title: 'CRC32 calculation altered from standard XOR to addition',
      filePath: 'src/lib/checksum.ts',
      lineStart: 21,
      lineEnd: 21,
      severity: 'CRITICAL',
      category: 'correctness',
      evidence: '-    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];\n+    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
      explanation: 'The standard CRC32 algorithm uses bitwise XOR (^). Changing this to arithmetic addition (+) produces invalid checksums.',
      whyItMatters: 'Breaks all downstream data integrity validations and causes IEEE 802.3 test assertion failures.',
      confidence: 'HIGH',
      recommendation: 'Revert line 21 back to using bitwise XOR operator (^).',
      suggestedPatch: '--- a/src/lib/checksum.ts\n+++ b/src/lib/checksum.ts\n@@ -21,1 +21,1 @@\n-    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];\n+    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];',
      verification: ['npm test'],
      remediationStatus: 'VALID',
      remediationReason: 'Patch cleanly replaces arithmetic addition with bitwise XOR on line 21 of src/lib/checksum.ts.',
      remediationChecks: {
        hasRecommendation: true,
        isSpecific: true,
        hasValidFilePath: true,
        hasDiffSyntax: true,
        hasDirectionalCorrectness: true,
        isSafeAdvisory: true
      }
    }
  ],
  architectureReview: {
    assessment: 'Standard checksum algorithm modification.',
    concerns: []
  },
  limitations: [],
  finalAssessment: {
    status: 'BLOCKED_BY_FAILURE',
    summary: 'Commit introduces a fatal CRC32 algorithm regression causing CI test suite failure in build-and-test.',
    recommendedNextStep: 'Restore bitwise XOR (^) in src/lib/checksum.ts before merging.',
    deterministicOverride: {
      overridden: true,
      originalStatus: 'READY_TO_SHIP',
      originalSummary: 'Model proposed READY_TO_SHIP but CI failure requires BLOCKED_BY_FAILURE.',
      policyReason: 'GitHub Actions CI reported failure in job build-and-test with known test assertion failure.',
      triggeringEvidence: [
        'GitHub Actions CI concluded with status: FAILURE',
        'Deterministic rule match: TEST_FAILURE in job build-and-test'
      ]
    }
  },
  deterministicCorrelation: {
    hasDeterministicMatch: true,
    primaryCategory: 'TEST_FAILURE',
    correlationSummary: 'Rule TEST_FAILURE matched 2 line(s) in job build-and-test.',
    diagnostics: [
      {
        id: 'diag-1',
        failureCategory: 'TEST_FAILURE',
        workflowName: 'CI',
        severity: 'HIGH',
        matchStrength: 'MEDIUM',
        summary: 'AssertionError: expected "81e9b7de" to be "feb118af"',
        jobName: 'build-and-test',
        runId: 41202826295,
        evidence: [
          {
            lineNumber: 881,
            content: 'AssertionError: expected "81e9b7de" to be "feb118af"',
            matchedPattern: 'expected.*to be'
          },
          {
            lineNumber: 903,
            content: 'Tests failed: 1, passed: 2, total: 3',
            matchedPattern: 'Tests failed'
          }
        ]
      }
    ]
  },
  directionalDiff: {
    totalFiles: 1,
    totalHunks: 1,
    hasOperatorChanges: true,
    formattedExplanation: 'Bitwise XOR (^) replaced by Arithmetic addition (+)',
    files: [
      {
        oldPath: 'src/lib/checksum.ts',
        newPath: 'src/lib/checksum.ts',
        changeType: 'modified',
        allOperatorDeltas: [
          {
            previousCode: 'crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];',
            introducedCode: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
            previousOperator: '^',
            introducedOperator: '+',
            description: 'Bitwise XOR (^) replaced by Arithmetic addition (+)'
          }
        ],
        hunks: [
          {
            oldStart: 21,
            newStart: 21,
            header: '@@ -21,1 +21,1 @@',
            previousCode: ['    crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];'],
            introducedCode: ['    crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];'],
            operatorDeltas: [
              {
                previousCode: 'crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];',
                introducedCode: 'crc = (crc >>> 8) + crcTable[(crc ^ data[i]) & 0xff];',
                previousOperator: '^',
                introducedOperator: '+',
                description: 'Bitwise XOR (^) replaced by Arithmetic addition (+)'
              }
            ]
          }
        ]
      }
    ]
  }
};

describe('Phase 12.6 Step 5: Frontend Ground-Truth Presentation Suite', () => {
  // Test 1: Verified CI Failure presentation
  it('renders Verified CI Failure with job name, expected CRC32, received CRC32, and line evidence', () => {
    render(<VerifiedCiEvidenceSection analysis={mockDefectiveAnalysis} />);

    expect(screen.getByTestId('ci-status-failure')).toBeInTheDocument();
    expect(screen.getByText('VERIFIED FAILURE')).toBeInTheDocument();
    expect(screen.getByText('build-and-test')).toBeInTheDocument();
    expect(screen.getByText('41202826295')).toBeInTheDocument();
    expect(screen.getByText('feb118af')).toBeInTheDocument();
    expect(screen.getByText('81e9b7de')).toBeInTheDocument();
    expect(screen.getByText('Line 881')).toBeInTheDocument();
    expect(screen.getByText('Line 903')).toBeInTheDocument();
  });

  // Test 2: Verified CI Success presentation
  it('renders Verified CI Success badge and clean status', () => {
    const successAnalysis: AiCommitAnalysis = {
      ...mockDefectiveAnalysis,
      ciStatus: 'SUCCESS',
      deterministicCorrelation: {
        hasDeterministicMatch: false,
        correlationSummary: 'Clean CI run with zero runner failures.'
      }
    };

    render(<VerifiedCiEvidenceSection analysis={successAnalysis} />);
    expect(screen.getByTestId('ci-status-success')).toBeInTheDocument();
    expect(screen.getByText('VERIFIED SUCCESS')).toBeInTheDocument();
  });

  // Test 3: Unknown / unconfigured / no workflow CI states
  it('renders NO_WORKFLOW and unknown CI state gracefully without inferring success', () => {
    const noWorkflowAnalysis: AiCommitAnalysis = {
      ...mockDefectiveAnalysis,
      ciStatus: 'NO_WORKFLOW'
    };
    const { rerender } = render(<VerifiedCiEvidenceSection analysis={noWorkflowAnalysis} />);
    expect(screen.getByTestId('ci-status-no-workflow')).toBeInTheDocument();
    expect(screen.getByText('NO WORKFLOW')).toBeInTheDocument();

    const skippedAnalysis: AiCommitAnalysis = {
      ...mockDefectiveAnalysis,
      ciStatus: 'SKIPPED'
    };
    rerender(<VerifiedCiEvidenceSection analysis={skippedAnalysis} />);
    expect(screen.getByTestId('ci-status-unknown')).toBeInTheDocument();
    expect(screen.getByText('NOT CONFIGURED (SKIPPED)')).toBeInTheDocument();
  });

  // Test 4: Deterministic 47-rule findings rendering without AI label
  it('renders Deterministic 47-rule findings with rule id, match strength, and runner lines without AI inference label', () => {
    render(<DeterministicFindingsSection analysis={mockDefectiveAnalysis} />);

    expect(screen.getByTestId('deterministic-findings-section')).toBeInTheDocument();
    expect(screen.getByText(/Section C: Deterministic 47-Rule Analyzer Findings/)).toBeInTheDocument();
    expect(screen.getByText('RULE: TEST_FAILURE')).toBeInTheDocument();
    expect(screen.getByText('MATCH STRENGTH: MEDIUM')).toBeInTheDocument();
    expect(screen.getByText('HIGH SEVERITY')).toBeInTheDocument();
    expect(screen.getByText(/Line 881/)).toBeInTheDocument();
    expect(screen.getByText(/contain zero LLM inference/i)).toBeInTheDocument();
  });

  // Test 5: AI-generated findings with heuristic confidence disclaimer
  it('renders AI findings clearly labeled with subjective disclaimer and heuristic confidence', () => {
    render(<AiInterpretationSection analysis={mockDefectiveAnalysis} />);

    expect(screen.getByTestId('ai-interpretation-section')).toBeInTheDocument();
    expect(screen.getByText(/Section D: AI-Generated Interpretation/)).toBeInTheDocument();
    expect(screen.getByText(/Subjective LLM Inference • Not Verified GitHub Fact/)).toBeInTheDocument();
    expect(screen.getByText(/CONFIDENCE: HIGH \(Subjective Heuristic\)/)).toBeInTheDocument();
    expect(screen.getByText(/CRC32 calculation altered from standard XOR to addition/)).toBeInTheDocument();
    expect(screen.getByText(/Breaks all downstream data integrity validations/)).toBeInTheDocument();
  });

  // Test 6: Directional code comparison (previous ^ vs introduced +)
  it('renders directional diff showing baseline XOR (^) and introduced addition (+)', () => {
    render(<DirectionalDiffSection analysis={mockDefectiveAnalysis} />);

    expect(screen.getByTestId('directional-diff-section')).toBeInTheDocument();
    expect(screen.getByTestId('operator-delta-highlight')).toBeInTheDocument();
    expect(screen.getByText(/Bitwise XOR \(\^\) replaced by Arithmetic addition \(\+\)/)).toBeInTheDocument();
    expect(screen.getByText(/PREVIOUS CODE/)).toBeInTheDocument();
    expect(screen.getByText(/INTRODUCED CODE/)).toBeInTheDocument();
    expect(screen.getByText('src/lib/checksum.ts')).toBeInTheDocument();
  });

  // Test 7: Remediation statuses (VALID, INVALID, INCOMPLETE, UNSUPPORTED)
  it('renders all 4 remediation statuses correctly with check breakdown', () => {
    const findings: AiFinding[] = [
      {
        ...mockDefectiveAnalysis.findings[0],
        id: 'F-VALID',
        remediationStatus: 'VALID'
      },
      {
        ...mockDefectiveAnalysis.findings[0],
        id: 'F-INVALID',
        remediationStatus: 'INVALID'
      },
      {
        ...mockDefectiveAnalysis.findings[0],
        id: 'F-INCOMPLETE',
        remediationStatus: 'INCOMPLETE'
      },
      {
        ...mockDefectiveAnalysis.findings[0],
        id: 'F-UNSUPPORTED',
        remediationStatus: 'UNSUPPORTED'
      }
    ];

    render(<RemediationValidationSection findings={findings} />);
    expect(screen.getByTestId('remediation-status-valid')).toBeInTheDocument();
    expect(screen.getByTestId('remediation-status-invalid')).toBeInTheDocument();
    expect(screen.getByTestId('remediation-status-incomplete')).toBeInTheDocument();
    expect(screen.getByTestId('remediation-status-unsupported')).toBeInTheDocument();

    // Check individual 6 deterministic verification checks are displayed
    expect(screen.getAllByText('Recommendation Specificity:').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('File & Evidence Alignment:').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Unified-Diff Syntax:').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Directional Operator Restoration:').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Safety Advisory Filter:').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Human Review Authority:').length).toBeGreaterThanOrEqual(1);
  });

  // Test 8: Mandatory human review warning banner presence
  it('displays mandatory trust notice and HUMAN REVIEW REQUIRED badge', () => {
    render(<RemediationValidationSection findings={mockDefectiveAnalysis.findings} />);

    expect(screen.getByTestId('mandatory-remediation-warning')).toBeInTheDocument();
    expect(screen.getByText(/"VALID means the proposed remediation passed DeployPulse's implemented deterministic checks. It does not guarantee semantic correctness. Human review is required."/i)).toBeInTheDocument();
    expect(screen.getByTestId('human-review-required-badge')).toBeInTheDocument();
    expect(screen.getByText('HUMAN REVIEW REQUIRED')).toBeInTheDocument();
  });

  // Test 9: Deterministic Policy Gate override panel (original proposal vs enforced verdict)
  it('renders Deterministic Policy Gate override banner when model proposal contradicts CI failure', () => {
    render(<FinalAssessmentSection finalAssessment={mockDefectiveAnalysis.finalAssessment} />);

    expect(screen.getByTestId('final-assessment-section')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-badge-blocked')).toBeInTheDocument();
    expect(screen.getByText('BLOCKED BY CI FAILURE')).toBeInTheDocument();

    expect(screen.getByTestId('policy-gate-override-panel')).toBeInTheDocument();
    expect(screen.getByText('DETERMINISTIC POLICY OVERRIDE ACTIVE')).toBeInTheDocument();
    expect(screen.getByText('Original Model Proposal:')).toBeInTheDocument();
    expect(screen.getByText('READY_TO_SHIP')).toBeInTheDocument();
    expect(screen.getByText('Enforced Policy Gate Verdict:')).toBeInTheDocument();
    expect(screen.getByText('BLOCKED_BY_FAILURE')).toBeInTheDocument();
    expect(screen.getByText(/GitHub Actions CI reported failure in job build-and-test/)).toBeInTheDocument();
  });

  // Test 10: Graceful handling of missing optional fields / legacy records
  it('gracefully handles missing optional fields and legacy records without crashing', () => {
    const minimalAnalysis: AiCommitAnalysis = {
      id: 'rev-min',
      repoId: 1,
      commitSha: '1111111111111111111111111111111111111111',
      parentSha: null,
      repoOwner: 'testowner',
      repoName: 'testrepo',
      branch: 'main',
      commitMessage: 'simple chore',
      commitTimestamp: '2026-10-31T00:00:00.000Z',
      authorName: 'Developer',
      modelName: 'qwen2.5-coder:3b',
      modelVersion: '3b-instruct-q4_K_M',
      createdAt: '2026-10-31T00:00:00.000Z',
      updatedAt: '2026-10-31T00:00:00.000Z',
      lifecycleStage: 'REVIEWED',
      ciStatus: 'NO_WORKFLOW',
      deploymentStatus: 'UNKNOWN_OR_NOT_CONFIGURED',
      commitSummary: {
        title: 'Chore update',
        description: 'No logic changes',
        filesChanged: 1,
        changeType: ['other']
      },
      functionalChanges: [],
      findings: [],
      architectureReview: { assessment: 'Standard', concerns: [] },
      limitations: [],
      finalAssessment: {
        status: 'READY_TO_SHIP',
        summary: 'No issues found.'
      }
    };

    const { container: c1 } = render(<CommitOverviewSection analysis={minimalAnalysis} />);
    expect(c1).toBeInTheDocument();

    const { container: c2 } = render(<VerifiedCiEvidenceSection analysis={minimalAnalysis} />);
    expect(c2).toBeInTheDocument();

    const { container: c3 } = render(<DeterministicFindingsSection analysis={minimalAnalysis} />);
    expect(c3).toBeInTheDocument();

    const { container: c4 } = render(<AiInterpretationSection analysis={minimalAnalysis} />);
    expect(c4).toBeInTheDocument();

    const { container: c5 } = render(<DirectionalDiffSection analysis={minimalAnalysis} />);
    expect(c5).toBeInTheDocument();

    const { container: c6 } = render(<RemediationValidationSection findings={minimalAnalysis.findings} />);
    expect(c6).toBeInTheDocument();

    const { container: c7 } = render(<FinalAssessmentSection finalAssessment={minimalAnalysis.finalAssessment} />);
    expect(c7).toBeInTheDocument();
    expect(screen.getByText('Deterministic Policy Gate: Aligned')).toBeInTheDocument();
  });
});
