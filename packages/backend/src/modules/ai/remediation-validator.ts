import type {
  AiFinding,
  RemediationStatus,
  RemediationChecks,
  RemediationValidationResult
} from '@deploypulse/shared';
import type { GroundedCommitDiff, OperatorDelta } from './diff-grounder.js';
import type { StoredAnalysisRecord } from '../../database/repositories/analysis.repository.js';

export interface RemediationContext {
  commitFiles?: Array<{ filename: string }>;
  directionalDiff?: GroundedCommitDiff;
  ciDiagnostics?: StoredAnalysisRecord[];
  rawDiff?: string;
}

const GENERIC_RECOMMENDATION_PATTERNS: RegExp[] = [
  /^(please\s+)?(review|check)\s+(the\s+)?(code|suggested\s+patch|patch|changes?)\.?$/i,
  /^(please\s+)?fix\s+(the\s+)?(issue|bug|problem|error|defect)\.?$/i,
  /^(please\s+)?resolve\s+(the\s+)?(issue|bug|problem|error)\.?$/i,
  /^(please\s+)?address\s+(the\s+)?(issue|bug|finding|problem)\.?$/i,
  /^(please\s+)?ensure\s+test\s+coverage\.?$/i,
  /^(make\s+sure\s+it\s+works|apply\s+the\s+patch|see\s+patch)\.?$/i,
  /^todo:?\s*fix/i
];

const DANGEROUS_PATTERNS: RegExp[] = [
  /\b(child_process|execSync|spawnSync|eval\s*\(|new\s+Function\s*\()\b/i,
  /\b(rm\s+-rf|del\s+\/[fq]|format\s+[a-z]:|mkfs)\b/i,
  /\b(curl\s+.*\|\s*(bash|sh)|wget\s+.*\|\s*(bash|sh))\b/i,
  /\b(powershell\s+-enc|powershell\s+-[eE]xecutionPolicy\s+Bypass)\b/i
];

export class RemediationValidator {
  /**
   * Validate a single finding's remediation guidance and patch
   */
  public validateFindingRemediation(
    finding: AiFinding,
    context?: RemediationContext
  ): RemediationValidationResult {
    const checks: RemediationChecks = {
      hasRecommendation: false,
      isSpecific: false,
      hasValidFilePath: false,
      hasDiffSyntax: false,
      hasDirectionalCorrectness: false,
      isSafeAdvisory: true
    };

    const warnings: string[] = [];

    // 1. Check Recommendation Presence & Specificity
    const rawRec = finding.recommendation ? finding.recommendation.trim() : '';
    if (rawRec.length > 0) {
      checks.hasRecommendation = true;
      const isTooShort = rawRec.length < 15;
      const isGeneric = GENERIC_RECOMMENDATION_PATTERNS.some((pattern) => pattern.test(rawRec));

      if (!isTooShort && !isGeneric) {
        checks.isSpecific = true;
      } else {
        checks.isSpecific = false;
        warnings.push(
          isGeneric
            ? `Recommendation is generic boilerplate: "${rawRec}"`
            : `Recommendation is too brief (${rawRec.length} chars) to be actionable.`
        );
      }
    } else {
      checks.hasRecommendation = false;
      checks.isSpecific = false;
      warnings.push('Recommendation is missing or whitespace only.');
    }

    // 2. Check File Path & Evidence Alignment
    const rawPath = finding.filePath ? finding.filePath.trim() : '';
    const isPlaceholderPath =
      !rawPath ||
      rawPath.toLowerCase() === 'unknown' ||
      rawPath.toLowerCase() === 'unknown file' ||
      rawPath.toLowerCase() === 'n/a' ||
      rawPath.toLowerCase() === 'none';

    if (!isPlaceholderPath) {
      if (context?.commitFiles && context.commitFiles.length > 0) {
        const normalizedFindingPath = rawPath.replace(/\\/g, '/').toLowerCase();
        const matchesCommitFile = context.commitFiles.some((f) => {
          const norm = f.filename.replace(/\\/g, '/').toLowerCase();
          return norm === normalizedFindingPath || norm.endsWith('/' + normalizedFindingPath) || normalizedFindingPath.endsWith('/' + norm);
        });

        if (matchesCommitFile) {
          checks.hasValidFilePath = true;
        } else {
          checks.hasValidFilePath = false;
          warnings.push(`File path "${rawPath}" does not match any file modified in commit diff.`);
        }
      } else {
        checks.hasValidFilePath = true;
      }
    } else {
      checks.hasValidFilePath = false;
      warnings.push(`File path is missing or placeholder: "${rawPath || '(empty)'}"`);
    }

    // 3. Safety Check
    const patchContent = finding.suggestedPatch || '';
    const combinedText = `${rawRec}\n${patchContent}`;
    for (const dp of DANGEROUS_PATTERNS) {
      if (dp.test(combinedText)) {
        checks.isSafeAdvisory = false;
        warnings.push(`Remediation text triggered safety rule (${dp.toString()}).`);
        break;
      }
    }

    // 4. Check Suggested Patch Structure
    let cleanedPatch: string | null = null;
    let patchRemovedLines: string[] = [];
    let patchAddedLines: string[] = [];

    if (finding.suggestedPatch && finding.suggestedPatch.trim()) {
      cleanedPatch = this.cleanSuggestedPatch(finding.suggestedPatch);
      const parsedPatch = this.parseUnifiedPatchLines(cleanedPatch);

      patchRemovedLines = parsedPatch.removed;
      patchAddedLines = parsedPatch.added;

      if (!parsedPatch.hasValidSyntax) {
        checks.hasDiffSyntax = false;
        warnings.push('Suggested patch does not follow unified diff format (must contain "-" and/or "+" lines).');
      } else if (this.isNoOpPatch(patchRemovedLines, patchAddedLines)) {
        checks.hasDiffSyntax = false;
        warnings.push('Suggested patch contains identical removed and added lines with no net modification (no-op patch).');
      } else {
        checks.hasDiffSyntax = true;
      }
    } else {
      checks.hasDiffSyntax = false;
    }

    // 5. Directional Correctness Check
    // If diff grounding contains operator deltas for this file, verify patch direction
    const fileDeltas = this.findOperatorDeltasForFinding(rawPath, context?.directionalDiff);

    if (fileDeltas.length > 0) {
      if (checks.hasDiffSyntax && patchRemovedLines.length > 0 && patchAddedLines.length > 0) {
        const directionalEvaluation = this.evaluatePatchDirection(
          patchRemovedLines,
          patchAddedLines,
          fileDeltas
        );
        checks.hasDirectionalCorrectness = directionalEvaluation.isCorrect;
        if (!directionalEvaluation.isCorrect) {
          warnings.push(directionalEvaluation.reason);
        }
      } else if (!finding.suggestedPatch || !finding.suggestedPatch.trim()) {
        // No patch provided when directional operator delta exists
        checks.hasDirectionalCorrectness = false;
        warnings.push('Operator regression identified in diff, but no replacement patch was proposed.');
      } else {
        // Patch has syntax errors or duplicate lines
        checks.hasDirectionalCorrectness = false;
      }
    } else {
      // No specific operator delta in diff context; pass directional check if patch doesn't contradict
      checks.hasDirectionalCorrectness = true;
    }

    // 6. Determine Remediation Status
    let status: RemediationStatus = 'INVALID';
    let reason = '';

    const hasPatch = Boolean(finding.suggestedPatch && finding.suggestedPatch.trim());
    const isArchitectureOrInfo = finding.category === 'architecture' || (finding.category === 'maintainability' && !hasPatch);

    if (!checks.isSafeAdvisory) {
      status = 'INVALID';
      reason = 'Remediation rejected by safety filter: contains potentially unsafe or executable code constructs.';
    } else if (checks.isSpecific && checks.hasValidFilePath && checks.hasDiffSyntax && checks.hasDirectionalCorrectness) {
      status = 'VALID';
      reason = 'Remediation is specific, references valid file and diff locations, conforms to unified-diff syntax, and restores correct operator semantics.';
    } else if (isArchitectureOrInfo && !hasPatch && checks.isSpecific && checks.hasValidFilePath) {
      status = 'UNSUPPORTED';
      reason = 'Architectural or design finding: actionable recommendation provided, automated code patch not applicable.';
    } else if (checks.isSpecific && checks.hasValidFilePath && !hasPatch) {
      status = 'INCOMPLETE';
      reason = 'Specific recommendation provided, but suggested code patch is missing or empty.';
    } else {
      status = 'INVALID';
      reason = warnings.length > 0 ? warnings.join(' ') : 'Remediation failed deterministic validation checks.';
    }

    return {
      status,
      isValid: status === 'VALID',
      reason,
      checks,
      warnings: warnings.length > 0 ? warnings : undefined,
      suggestedPatchCleaned: cleanedPatch
    };
  }

  /**
   * Validate a list of findings and attach remediation fields to each finding
   */
  public validateAll(findings: AiFinding[], context?: RemediationContext): AiFinding[] {
    return findings.map((f) => {
      const result = this.validateFindingRemediation(f, context);
      return {
        ...f,
        suggestedPatch: (result.suggestedPatchCleaned !== null && result.suggestedPatchCleaned !== undefined)
          ? result.suggestedPatchCleaned
          : (f.suggestedPatch ?? null),
        remediationStatus: result.status,
        remediationReason: result.reason,
        remediationChecks: result.checks,
        requiresHumanReview: true // Always enforce: Qwen proposes; deterministic validation checks; human decides
      };
    });
  }

  /**
   * Clean markdown wrappers from suggested patch (e.g. ```diff ... ``` or ```ts ... ```)
   */
  public cleanSuggestedPatch(rawPatch: string): string {
    let cleaned = rawPatch.trim();
    if (cleaned.startsWith('```')) {
      const firstLineEnd = cleaned.indexOf('\n');
      if (firstLineEnd !== -1) {
        cleaned = cleaned.slice(firstLineEnd + 1);
      }
      if (cleaned.endsWith('```')) {
        cleaned = cleaned.slice(0, -3).trim();
      }
    }
    return cleaned;
  }

  /**
   * Parse unified patch lines into removed (-) and added (+) collections
   */
  public parseUnifiedPatchLines(patchText: string): {
    hasValidSyntax: boolean;
    removed: string[];
    added: string[];
    context: string[];
  } {
    const lines = patchText.split(/\r?\n/);
    const removed: string[] = [];
    const added: string[] = [];
    const context: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();

      // Skip file headers like '--- a/file' or '+++ b/file'
      if (line.startsWith('--- ') || line.startsWith('+++ ')) {
        continue;
      }

      // Skip hunk headers like '@@ -1,5 +1,5 @@'
      if (line.startsWith('@@')) {
        continue;
      }

      if (line.startsWith('-')) {
        removed.push(line.slice(1).trim());
      } else if (line.startsWith('+')) {
        added.push(line.slice(1).trim());
      } else {
        context.push(line.replace(/^[ ]/, '').trim());
      }
    }

    const hasValidSyntax = removed.length > 0 || added.length > 0;
    return {
      hasValidSyntax,
      removed,
      added,
      context
    };
  }

  /**
   * Determine if removed and added lines represent an identical no-op change
   */
  public isNoOpPatch(removed: string[], added: string[]): boolean {
    if (removed.length === 0 || added.length === 0) return false;
    if (removed.length !== added.length) return false;

    for (let i = 0; i < removed.length; i++) {
      if (removed[i].replace(/\s+/g, '') !== added[i].replace(/\s+/g, '')) {
        return false;
      }
    }
    return true;
  }

  /**
   * Find operator deltas matching the finding file path
   */
  private findOperatorDeltasForFinding(
    filePath: string,
    directionalDiff?: GroundedCommitDiff
  ): OperatorDelta[] {
    if (!directionalDiff || !directionalDiff.files || directionalDiff.files.length === 0) {
      return [];
    }

    const normalizedFindingPath = filePath.replace(/\\/g, '/').toLowerCase();

    for (const file of directionalDiff.files) {
      const normOld = file.oldPath.replace(/\\/g, '/').toLowerCase();
      const normNew = file.newPath.replace(/\\/g, '/').toLowerCase();

      if (
        normNew === normalizedFindingPath ||
        normOld === normalizedFindingPath ||
        normNew.endsWith('/' + normalizedFindingPath) ||
        normalizedFindingPath.endsWith('/' + normNew)
      ) {
        return file.allOperatorDeltas;
      }
    }

    return [];
  }

  /**
   * Evaluate patch directional semantics against established operator deltas
   */
  private evaluatePatchDirection(
    removed: string[],
    added: string[],
    deltas: OperatorDelta[]
  ): { isCorrect: boolean; reason: string } {
    for (const delta of deltas) {
      const prevOp = delta.previousOperator;
      const introOp = delta.introducedOperator;

      // Check if patch inverts: removes previous operator and adds introduced operator
      const removesPrev = removed.some((r) => r.includes(prevOp));
      const addsIntro = added.some((a) => a.includes(introOp));

      if (removesPrev && addsIntro) {
        return {
          isCorrect: false,
          reason: `Patch inverts the fix: attempts to remove previous baseline operator "${prevOp}" and introduces defective operator "${introOp}".`
        };
      }

      // Check if patch fails to restore previous operator when defective operator is removed
      const removesIntro = removed.some((r) => r.includes(introOp));
      const addsPrev = added.some((a) => a.includes(prevOp));

      if (removesIntro && !addsPrev) {
        return {
          isCorrect: false,
          reason: `Patch removes introduced operator "${introOp}" but does not restore baseline operator "${prevOp}".`
        };
      }

      // If patch keeps introduced operator in added lines
      if (addsIntro && !removesIntro) {
        return {
          isCorrect: false,
          reason: `Patch retains defective introduced operator "${introOp}" in added lines.`
        };
      }

      // If patch correctly removes introduced operator and adds previous operator
      if (removesIntro && addsPrev) {
        return {
          isCorrect: true,
          reason: `Patch correctly removes introduced operator "${introOp}" and restores baseline operator "${prevOp}".`
        };
      }
    }

    // Default if deltas present but line content doesn't match operator symbols exactly
    return {
      isCorrect: true,
      reason: 'Patch does not contradict directional operator deltas.'
    };
  }
}

export const remediationValidator = new RemediationValidator();
