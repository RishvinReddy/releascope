import type {
  AiCommitSummary,
  AiFunctionalChange,
  AiFinding,
  AiArchitectureReview,
  AiOverallAssessment,
  AiFindingCategory,
  AiFindingSeverity,
  AiFindingConfidence,
  DeterministicOverrideInfo,
  AiCiStatus
} from '@deploypulse/shared';

export interface ParsedLlmOutput {
  commitSummary: AiCommitSummary;
  functionalChanges: AiFunctionalChange[];
  findings: AiFinding[];
  architectureReview: AiArchitectureReview;
  finalAssessment: AiOverallAssessment;
  limitations: string[];
}

const VALID_CATEGORIES: Set<AiFindingCategory> = new Set([
  'correctness',
  'security',
  'performance',
  'maintainability',
  'architecture'
]);

const CATEGORY_MAP: Record<string, AiFindingCategory> = {
  BUG: 'correctness',
  CORRECTNESS: 'correctness',
  SECURITY: 'security',
  PERFORMANCE: 'performance',
  MAINTAINABILITY: 'maintainability',
  ARCHITECTURE: 'architecture',
  CODE_QUALITY: 'maintainability'
};

const VALID_SEVERITIES: Set<AiFindingSeverity> = new Set([
  'CRITICAL',
  'HIGH',
  'MEDIUM',
  'LOW',
  'INFO'
]);

const VALID_CONFIDENCES: Set<AiFindingConfidence> = new Set([
  'HIGH',
  'MEDIUM',
  'LOW'
]);

type AssessmentStatus = AiOverallAssessment['status'];

const VALID_ASSESSMENTS: Set<AssessmentStatus> = new Set([
  'READY_TO_SHIP',
  'REVIEW_REQUIRED',
  'CHANGES_REQUESTED',
  'BLOCKED_BY_FAILURE'
]);

const ASSESSMENT_MAP: Record<string, AssessmentStatus> = {
  APPROVED: 'READY_TO_SHIP',
  READY_TO_SHIP: 'READY_TO_SHIP',
  APPROVED_WITH_COMMENTS: 'REVIEW_REQUIRED',
  REVIEW_REQUIRED: 'REVIEW_REQUIRED',
  NEEDS_HUMAN_TRIAGE: 'REVIEW_REQUIRED',
  CHANGES_REQUESTED: 'CHANGES_REQUESTED',
  BLOCKED_BY_FAILURE: 'BLOCKED_BY_FAILURE',
  BLOCKED: 'BLOCKED_BY_FAILURE'
};

export class AiSchemaValidator {
  /**
   * Safely extract and parse JSON from LLM response text, stripping any markdown wrappers or preamble
   */
  public parseRawResponse(raw: string): any {
    let cleaned = raw.trim();

    // Strip markdown code fences if model enclosed JSON in ```json ... ```
    if (cleaned.startsWith('```')) {
      const firstLineEnd = cleaned.indexOf('\n');
      if (firstLineEnd !== -1) {
        cleaned = cleaned.slice(firstLineEnd + 1);
      }
      if (cleaned.endsWith('```')) {
        cleaned = cleaned.slice(0, -3).trim();
      }
    }

    // Try direct parse first
    try {
      return JSON.parse(cleaned);
    } catch {
      // Find outermost curly braces if there's leading or trailing text
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        const jsonSlice = cleaned.slice(firstBrace, lastBrace + 1);
        try {
          return JSON.parse(jsonSlice);
        } catch (innerErr: any) {
          throw new Error(`Failed to parse extracted JSON slice from LLM: ${innerErr.message}`);
        }
      }
      throw new Error('LLM output does not contain valid JSON object');
    }
  }

  /**
   * Validate and normalize parsed JSON into strict ParsedLlmOutput
   */
  public validateAndNormalize(
    rawObj: any,
    fallbackContext: {
      commitMessage: string;
      filesChangedCount: number;
    }
  ): ParsedLlmOutput {
    const obj = typeof rawObj === 'object' && rawObj !== null ? rawObj : {};

    // 1. Commit Summary
    const summaryRaw = obj.commitSummary || {};
    const commitSummary: AiCommitSummary = {
      title: typeof summaryRaw.title === 'string' && summaryRaw.title.trim()
        ? summaryRaw.title.trim()
        : fallbackContext.commitMessage.split('\n')[0].slice(0, 80) || 'Commit Analysis',
      description: typeof summaryRaw.description === 'string' && summaryRaw.description.trim()
        ? summaryRaw.description.trim()
        : fallbackContext.commitMessage || 'Automated code review',
      filesChanged: typeof summaryRaw.filesChanged === 'number'
        ? summaryRaw.filesChanged
        : fallbackContext.filesChangedCount,
      changeType: Array.isArray(summaryRaw.changeType) && summaryRaw.changeType.length > 0
        ? summaryRaw.changeType
        : ['other']
    };

    // 2. Functional Changes
    const functionalChanges: AiFunctionalChange[] = [];
    if (Array.isArray(obj.functionalChanges)) {
      for (const item of obj.functionalChanges) {
        if (item && typeof item === 'object') {
          functionalChanges.push({
            area: String(item.area || 'Core Module'),
            summary: String(item.summary || item.description || 'Changes made to component'),
            impact: String(item.impact || 'MODIFIED')
          });
        }
      }
    }

    // 3. Findings
    const findings: AiFinding[] = [];
    if (Array.isArray(obj.findings)) {
      for (let i = 0; i < obj.findings.length; i++) {
        const f = obj.findings[i];
        if (f && typeof f === 'object') {
          const rawCat = String(f.category || 'maintainability');
          const mappedCat: AiFindingCategory =
            VALID_CATEGORIES.has(rawCat.toLowerCase() as any)
              ? (rawCat.toLowerCase() as AiFindingCategory)
              : CATEGORY_MAP[rawCat.toUpperCase()] || 'maintainability';

          const sev = String(f.severity || 'LOW').toUpperCase();
          const conf = String(f.confidence || 'MEDIUM').toUpperCase();

          findings.push({
            id: String(f.id || `finding-${i + 1}`),
            title: String(f.title || `Finding ${i + 1}`),
            category: mappedCat,
            severity: VALID_SEVERITIES.has(sev as any) ? (sev as AiFindingSeverity) : 'LOW',
            confidence: VALID_CONFIDENCES.has(conf as any) ? (conf as AiFindingConfidence) : 'MEDIUM',
            filePath: String(f.filePath || f.file_path || 'Unknown file'),
            lineStart: typeof f.lineStart === 'number' ? f.lineStart : (typeof f.line_start === 'number' ? f.line_start : null),
            lineEnd: typeof f.lineEnd === 'number' ? f.lineEnd : (typeof f.line_end === 'number' ? f.line_end : null),
            evidence: String(f.evidence || ''),
            explanation: String(f.explanation || 'Code review observation'),
            whyItMatters: f.whyItMatters ? String(f.whyItMatters) : (f.why_it_matters ? String(f.why_it_matters) : undefined),
            recommendation: String(f.recommendation || 'Review code changes and ensure test coverage'),
            suggestedPatch: f.suggestedPatch ? String(f.suggestedPatch) : (f.suggested_patch ? String(f.suggested_patch) : null),
            verification: Array.isArray(f.verification) ? f.verification.map(String) : []
          });
        }
      }
    }

    // 4. Architecture Review
    const archRaw = obj.architectureReview || {};
    const architectureReview: AiArchitectureReview = {
      assessment: typeof archRaw.assessment === 'string' && archRaw.assessment.trim()
        ? archRaw.assessment.trim()
        : 'Code changes fit the existing codebase structure without breaking architectural boundaries.',
      concerns: Array.isArray(archRaw.concerns) ? archRaw.concerns.map(String) : []
    };

    // 5. Final Assessment
    const assessRaw = obj.finalAssessment || {};
    let assessStatus: AssessmentStatus = 'READY_TO_SHIP';
    const rawStatus = String(assessRaw.status || '').toUpperCase();

    if (VALID_ASSESSMENTS.has(rawStatus as any)) {
      assessStatus = rawStatus as AssessmentStatus;
    } else if (ASSESSMENT_MAP[rawStatus]) {
      assessStatus = ASSESSMENT_MAP[rawStatus];
    } else {
      // Auto-compute sensible status based on findings severity
      const hasCritical = findings.some((f) => f.severity === 'CRITICAL');
      const hasHigh = findings.some((f) => f.severity === 'HIGH');
      if (hasCritical) {
        assessStatus = 'CHANGES_REQUESTED';
      } else if (hasHigh) {
        assessStatus = 'CHANGES_REQUESTED';
      } else if (findings.length > 0) {
        assessStatus = 'REVIEW_REQUIRED';
      } else {
        assessStatus = 'READY_TO_SHIP';
      }
    }

    const finalAssessment: AiOverallAssessment = {
      status: assessStatus,
      summary: typeof assessRaw.summary === 'string' && assessRaw.summary.trim()
        ? assessRaw.summary.trim()
        : `Analysis complete: ${findings.length} findings identified.`,
      recommendedNextStep: assessRaw.recommendedNextStep
        ? String(assessRaw.recommendedNextStep)
        : assessStatus === 'CHANGES_REQUESTED'
        ? 'Address identified critical/high code review findings before merging.'
        : 'Proceed with standard pipeline verification.'
    };

    // 6. Limitations
    const limitations: string[] = Array.isArray(obj.limitations)
      ? obj.limitations.map(String)
      : ['Static semantic analysis performed without runtime debugger attached.'];

    return {
      commitSummary,
      functionalChanges,
      findings,
      architectureReview,
      finalAssessment,
      limitations
    };
  }

  /**
   * Evaluate the candidate assessment against deterministic policy invariants
   */
  public applyPolicyGate(
    candidate: AiOverallAssessment,
    context?: PolicyGateContext
  ): PolicyGateResult {
    return deterministicPolicyGate.evaluate(candidate, context);
  }
}

export interface PolicyGateDiagnostic {
  failure_category: string;
  severity: string;
  summary?: string;
  evidence_json?: string;
  rule_id?: string;
  [key: string]: any;
}

export interface PolicyGateContext {
  ciStatus?: AiCiStatus | string;
  ciWorkflowName?: string;
  ciRunId?: number;
  deterministicDiagnostics?: PolicyGateDiagnostic[];
  findings?: AiFinding[];
}

export interface PolicyGateResult {
  finalAssessment: AiOverallAssessment;
  originalAssessment: AiOverallAssessment;
  overridden: boolean;
  policyReason?: string;
  triggeringEvidence?: string[];
}

export class DeterministicPolicyGate {
  /**
   * Deterministic Policy Gate:
   * Enforces that an objectively failing CI pipeline, established HIGH/CRITICAL
   * test failure, or findings with invalid remediation / critical severity
   * strictly blocks a final assessment of READY_TO_SHIP.
   */
  public evaluate(candidate: AiOverallAssessment, context?: PolicyGateContext): PolicyGateResult {
    const originalAssessment: AiOverallAssessment = {
      status: candidate.status,
      summary: candidate.summary,
      recommendedNextStep: candidate.recommendedNextStep
    };

    // If candidate assessment is not READY_TO_SHIP, it already denies approval
    if (candidate.status !== 'READY_TO_SHIP') {
      return {
        finalAssessment: candidate,
        originalAssessment,
        overridden: false
      };
    }

    const ciStatus = context?.ciStatus;
    const diagnostics = context?.deterministicDiagnostics || [];
    const findings = context?.findings || [];

    // Condition 1: Verified CI Status is explicitly FAILURE
    const isCiFailure = ciStatus === 'FAILURE';

    // Condition 2: Established HIGH or CRITICAL test or build failure
    const blockingDiagnostics = diagnostics.filter((d) => {
      const sev = String(d.severity || '').toUpperCase();
      const cat = String(d.failure_category || '').toUpperCase();
      const isHighOrCritical = sev === 'HIGH' || sev === 'CRITICAL';
      const isBlockingCategory =
        cat === 'TEST_FAILURE' ||
        cat === 'BUILD_FAILURE' ||
        cat === 'SYNTAX_ERROR' ||
        cat === 'TYPE_ERROR' ||
        cat === 'OUT_OF_MEMORY' ||
        cat === 'TIMEOUT';
      return isHighOrCritical && isBlockingCategory;
    });

    // Condition 3: Findings with invalid remediation or critical/high severity
    const blockingFindings = findings.filter(
      (f) => f.remediationStatus === 'INVALID' || f.severity === 'CRITICAL' || f.severity === 'HIGH'
    );

    const hasBlockingDiagnostics = blockingDiagnostics.length > 0;
    const hasBlockingFindings = blockingFindings.length > 0;

    if (!isCiFailure && !hasBlockingDiagnostics && !hasBlockingFindings) {
      // No deterministic failure established
      return {
        finalAssessment: candidate,
        originalAssessment,
        overridden: false
      };
    }

    // Build policy reason & evidence
    let policyReason = '';
    const triggeringEvidence: string[] = [];

    if (isCiFailure) {
      triggeringEvidence.push('CI Pipeline Status: FAILURE');
      if (context?.ciWorkflowName) {
        triggeringEvidence.push(`Workflow: ${context.ciWorkflowName}`);
      }
      if (context?.ciRunId) {
        triggeringEvidence.push(`Run ID: ${context.ciRunId}`);
      }
      policyReason = 'Automated CI pipeline reported FAILURE. A commit cannot be approved as READY_TO_SHIP when verified CI checks have failed.';
    }

    if (hasBlockingDiagnostics) {
      for (const bd of blockingDiagnostics) {
        const item = `[${bd.severity}] ${bd.failure_category}: ${bd.summary || 'Blocking failure diagnosed'}`;
        triggeringEvidence.push(item);
      }
      if (!policyReason) {
        policyReason = `Established ${blockingDiagnostics[0].severity} failure (${blockingDiagnostics[0].failure_category}). A commit cannot be approved as READY_TO_SHIP while deterministic blocking failures exist.`;
      }
    }

    if (hasBlockingFindings) {
      for (const bf of blockingFindings) {
        const item = bf.remediationStatus === 'INVALID'
          ? `[INVALID REMEDIATION] ${bf.title}: ${bf.remediationReason || 'Invalid suggested patch'}`
          : `[${bf.severity} FINDING] ${bf.title}`;
        triggeringEvidence.push(item);
      }
      if (!policyReason) {
        policyReason = `Code review contains unaddressed ${blockingFindings[0].severity} findings or invalid remediation. A commit cannot be approved as READY_TO_SHIP with invalid remediation.`;
      }
    }

    const overrideNotice = `[DETERMINISTIC POLICY OVERRIDE: CHANGES_REQUESTED]\nModel assessed this commit as READY_TO_SHIP, but deterministic CI evidence strictly prevents approval:\n- Reason: ${policyReason}\n\nOriginal Model Summary: ${candidate.summary}`;

    const deterministicOverride: DeterministicOverrideInfo = {
      overridden: true,
      originalStatus: candidate.status,
      originalSummary: candidate.summary,
      policyReason,
      triggeringEvidence
    };

    const finalAssessment: AiOverallAssessment = {
      status: 'CHANGES_REQUESTED',
      summary: overrideNotice,
      recommendedNextStep: 'Resolve failing automated tests and verify clean CI pipeline execution before merging.',
      deterministicOverride
    };

    return {
      finalAssessment,
      originalAssessment,
      overridden: true,
      policyReason,
      triggeringEvidence
    };
  }
}

export const deterministicPolicyGate = new DeterministicPolicyGate();
export const aiSchemaValidator = new AiSchemaValidator();
