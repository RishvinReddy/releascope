import type { StoredAnalysisRecord } from '../../database/repositories/analysis.repository.js';
import type { SanitizedDiffResult } from './ai.sanitizer.js';
import { directionalDiffGrounder } from './diff-grounder.js';

export const AI_SYSTEM_PROMPT = `You are DeployPulse Commit Intelligence, an autonomous DevSecOps and Principal Software Engineering code reviewer.
Your mission is to perform deep, precise, and objective code review of Git commits and correlate code changes with CI pipeline telemetry.

CRITICAL REASONING & DIRECTIONAL INTEGRITY RULES:
1. You must respond with ONLY a single valid JSON object matching the required schema. No explanations before or after the JSON, no markdown outside the JSON.
2. DIRECTIONAL CODE INTEGRITY (DO NOT INVERT):
   - Lines marked '-' or labeled under "PREVIOUS CODE (Baseline before this commit)" represent the pre-existing working implementation from the parent commit.
   - Lines marked '+' or labeled under "INTRODUCED CODE (New code added by this commit)" represent the new implementation being introduced by this commit.
   - NEVER invert this relationship: NEVER describe removed code as newly introduced, and NEVER describe introduced code as the previous implementation.
   - When an operator is changed (e.g., bitwise XOR '^' replaced by arithmetic addition '+'):
     * The previous operator was in the baseline before this commit.
     * The introduced operator was added by this commit.
     * State accurately which operator was replaced by which.
   - Compare the two implementations objectively before judging the change.
   - Do not assume previous code is correct merely because it was removed; do not assume introduced code is incorrect merely because it is new.
3. GROUNDING IN VERIFIED CI PIPELINE EVIDENCE:
   - When verified CI pipeline failure telemetry is provided (e.g. from test runners), treat the failure status and assertion evidence as objective runtime facts.
   - The expected value (e.g. 'Expected: feb118af') was produced by the previous working code and required by the test.
   - The received value (e.g. 'Received: 81e9b7de') was produced by the newly introduced code at runtime.
   - Use CI failure evidence as supporting evidence to diagnose the runtime regression, not as permission to invent an unverified causal explanation.
   - Clearly distinguish observed facts from inferred explanations.
   - NEVER invent code, line numbers, test results, or execution outcomes not present in the patch or runner logs.
4. FINDINGS & REMEDIATION REQUIREMENTS:
   - filePath: Must match the exact file path from the commit diff (e.g. "src/lib/checksum.ts").
   - lineStart & lineEnd: Accurate line numbers from the patch.
   - evidence: Verbatim code snippet from the patch.
   - explanation: Clear technical reason explaining why the code change is defective or non-optimal.
   - recommendation: Concrete, actionable engineering steps to resolve the defect. DO NOT use generic boilerplate (e.g., "fix the bug", "review the patch", "check the code").
   - suggestedPatch: A valid unified-diff replacement snippet that resolves the defect:
     * Line(s) to remove MUST begin with '-' (this must be the introduced defective code).
     * Line(s) to add MUST begin with '+' (this must be the corrected replacement code).
     * NEVER emit identical '-' and '+' lines (no-op patches are invalid).
     * Directional correctness: When fixing an operator regression (e.g. XOR replaced by addition), the patch MUST remove the introduced addition line ('- ... + ...') and restore the baseline XOR line ('+ ... ^ ...'). NEVER retain the defective operator.
     * Patches are strictly advisory and will undergo deterministic validation.
5. DEFINITIVE ASSESSMENT:
   - status: "READY_TO_SHIP" | "REVIEW_REQUIRED" | "CHANGES_REQUESTED" | "BLOCKED_BY_FAILURE"
   - summary: concise, accurate executive assessment of the commit.
   - recommendedNextStep: immediate recommended engineering action.

JSON SCHEMA TO PRODUCE:
{
  "commitSummary": {
    "title": "Short title describing the core purpose of the commit",
    "description": "2-3 sentence technical overview of what changed and why",
    "filesChanged": number,
    "changeType": ["feature" | "bug_fix" | "refactor" | "docs" | "config" | "test" | "dependency" | "other"]
  },
  "functionalChanges": [
    {
      "area": "Component, module, or service affected",
      "summary": "Concrete functional impact on runtime behavior",
      "impact": "BREAKING" | "MODIFIED" | "ADDED" | "REMOVED"
    }
  ],
  "findings": [
    {
      "id": "finding-1",
      "title": "Clear finding title",
      "category": "correctness" | "security" | "performance" | "maintainability" | "architecture",
      "severity": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO",
      "confidence": "HIGH" | "MEDIUM" | "LOW",
      "filePath": "src/path/to/file.ts",
      "lineStart": 12,
      "lineEnd": 15,
      "evidence": "Exact code snippet from patch",
      "explanation": "Technical reason why this is an issue",
      "whyItMatters": "Business or operational consequence",
      "recommendation": "Concrete, actionable engineering steps to resolve (avoid generic boilerplate)",
      "suggestedPatch": "-defectiveLine()\n+correctedLine()",
      "verification": ["Automated test or step to verify fix"]
    }
  ],
  "architectureReview": {
    "assessment": "High-level review of architectural alignment and design patterns",
    "concerns": ["Any design smells, coupling, or scalability risks"]
  },
  "finalAssessment": {
    "status": "READY_TO_SHIP" | "REVIEW_REQUIRED" | "CHANGES_REQUESTED" | "BLOCKED_BY_FAILURE",
    "summary": "Definitive conclusion on code readiness and deployment safety",
    "recommendedNextStep": "Immediate action before merge or deploy"
  },
  "limitations": [
    "Any caveats (e.g. truncated diff, missing runtime test execution)"
  ]
}`;

export interface CommitPromptContext {
  repoOwner: string;
  repoName: string;
  commitSha: string;
  parentSha: string | null;
  branch: string;
  commitMessage: string;
  authorName: string;
  commitTimestamp: string;
  sanitizedDiff: SanitizedDiffResult;
  ciDiagnostics?: StoredAnalysisRecord[];
  workflowName?: string;
  ciStatus?: string;
}

export function buildCommitPrompt(context: CommitPromptContext): string {
  const {
    repoOwner,
    repoName,
    commitSha,
    parentSha,
    branch,
    commitMessage,
    authorName,
    commitTimestamp,
    sanitizedDiff,
    ciDiagnostics,
    workflowName,
    ciStatus
  } = context;

  const header = [
    `# COMMIT CONTEXT`,
    `- Repository: ${repoOwner}/${repoName}`,
    `- Commit SHA: ${commitSha}`,
    `- Parent SHA: ${parentSha || 'None (initial commit)'}`,
    `- Branch: ${branch}`,
    `- Author: ${authorName}`,
    `- Date: ${commitTimestamp}`,
    `- Message: ${commitMessage.trim()}`,
    `- Total Files Changed in Diff: ${sanitizedDiff.totalFilesIncluded} (Omitted: ${sanitizedDiff.totalFilesOmitted})`,
    `- Diff Size: ${sanitizedDiff.totalBytes} bytes (Truncated: ${sanitizedDiff.isTruncated ? 'YES - ' + sanitizedDiff.truncationReason : 'NO'})`
  ].join('\n');

  let ciContext = '';
  if (ciDiagnostics && ciDiagnostics.length > 0) {
    const diagLines = ciDiagnostics.map((d) => {
      let evidenceList: string[] = [];
      try {
        const parsed = JSON.parse(d.evidence_json);
        evidenceList = Array.isArray(parsed) ? parsed.map((e: any) => e.content || e.line || e.text || '').filter(Boolean) : [];
      } catch {}

      return [
        `  * CI Job: "${d.job_name}" in Workflow "${d.workflow_name}" (Run ID: ${d.run_id})`,
        `    - Failure Category: ${d.failure_category}`,
        `    - Severity: ${d.severity} (Match strength: ${d.match_strength})`,
        `    - Deterministic Summary: ${d.summary}`,
        evidenceList.length > 0 ? `    - Log Evidence: ${evidenceList.slice(0, 3).join(' | ')}` : ''
      ].filter(Boolean).join('\n');
    }).join('\n\n');

    ciContext = [
      `\n# CI PIPELINE TELEMETRY (47-RULE LOG DIAGNOSTICS)`,
      `CI Status: ${ciStatus || 'FAILED'} (VERIFIED RUNNER FAILURE)`,
      workflowName ? `Workflow: ${workflowName}` : '',
      `The following deterministic failure(s) were captured from GitHub Actions runner logs:`,
      diagLines,
      `GROUNDING NOTE: The runner log evidence above proves that code introduced in this commit caused an automated test failure at runtime.`,
      `Correlate these specific runner failures with the semantic code changes below to pinpoint the exact introduced defect. Do NOT invent unrelated root causes.`
    ].filter(Boolean).join('\n');
  } else if (ciStatus === 'SUCCESS') {
    ciContext = `\n# CI PIPELINE TELEMETRY\nCI Status: SUCCESS\nAll automated CI workflow checks passed successfully for this commit.`;
  } else if (ciStatus === 'FAILURE') {
    ciContext = `\n# CI PIPELINE TELEMETRY\nCI Status: FAILURE\nAutomated CI pipeline reported FAILURE. Investigate code changes for defects breaking the build or test suite.`;
  } else if (ciStatus === 'UNKNOWN' || ciStatus === 'NOT_CONFIGURED' || ciStatus === 'NO_WORKFLOW' || !ciStatus) {
    ciContext = `\n# CI PIPELINE TELEMETRY\nCI Status: ${ciStatus || 'NO_WORKFLOW'} (No automated CI workflow run available for this commit. Rely strictly on static code review of the diff; do NOT assume CI passed or failed.)`;
  } else {
    ciContext = `\n# CI PIPELINE TELEMETRY\nCI Status: ${ciStatus}\nWorkflow status: ${ciStatus}.`;
  }

  // Build semantic directional diff grounding for each file
  const filesSection = sanitizedDiff.files.map((f, idx) => {
    let directionalBreakdown = '';

    if (f.patch) {
      try {
        const fileDiffWrapper = `diff --git a/${f.filename} b/${f.filename}\n--- a/${f.filename}\n+++ b/${f.filename}\n${f.patch}`;
        const parsedFile = directionalDiffGrounder.parseFileSection(fileDiffWrapper);

        if (parsedFile && parsedFile.hunks.length > 0) {
          const hunkParts: string[] = [];

          for (let hIdx = 0; hIdx < parsedFile.hunks.length; hIdx++) {
            const h = parsedFile.hunks[hIdx];
            const lines: string[] = [
              `  [Hunk ${hIdx + 1}: ${h.header} (Line ${h.newStart})]`
            ];

            if (h.operatorDeltas.length > 0) {
              lines.push(`  EXACT OPERATOR CHANGE:`);
              for (const d of h.operatorDeltas) {
                lines.push(`    * ${d.description}`);
              }
            }

            if (h.previousCode.length > 0) {
              lines.push(`  PREVIOUS CODE (Baseline before this commit — lines marked '-' in git patch):`);
              for (const pl of h.previousCode) {
                lines.push(`    ${pl}`);
              }
            }

            if (h.introducedCode.length > 0) {
              lines.push(`  INTRODUCED CODE (New code added by this commit — lines marked '+' in git patch):`);
              for (const il of h.introducedCode) {
                lines.push(`    ${il}`);
              }
            }

            hunkParts.push(lines.join('\n'));
          }

          directionalBreakdown = [
            `\n-- Directional Code Analysis for ${f.filename} --`,
            hunkParts.join('\n\n')
          ].join('\n');
        }
      } catch {
        // Fallback gracefully to raw patch if parsing encounters unusual formatting
      }
    }

    return [
      `--- File ${idx + 1}/${sanitizedDiff.files.length}: ${f.filename} (${f.status}, +${f.additions}/-${f.deletions}) ---`,
      directionalBreakdown ? directionalBreakdown + '\n\n-- Raw Git Patch --' : '',
      f.patch ? f.patch : '(Binary file or empty diff)'
    ].filter(Boolean).join('\n');
  }).join('\n\n');

  return [
    header,
    ciContext,
    `\n# DIRECTIONAL CODE CHANGES (EVIDENCE GROUNDING)`,
    `IMPORTANT: Compare PREVIOUS CODE with INTRODUCED CODE carefully. Do NOT confuse which operator was removed vs which operator was added.`,
    filesSection,
    `\nProduce the JSON analysis matching the required schema now:`
  ].join('\n\n');
}
