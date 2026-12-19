import type { FailureSummaryContext } from './analyzer.types.js';

export class AnalyzerSummary {
  /**
   * Generate a concise, deterministic, evidence-based diagnosis summary.
   * Communicates:
   * 1. What failed.
   * 2. What evidence supports the diagnosis.
   * 3. Why the category was selected.
   * 4. What remains uncertain.
   */
  public generateSummary(context: FailureSummaryContext): string {
    const {
      category,
      categoryDisplayName,
      matchStrength,
      isAmbiguous,
      competingCategoryDisplayName,
      topMatches,
      jobName
    } = context;

    if (category === 'UNKNOWN' || topMatches.length === 0) {
      return (
        `Job "${jobName}" failed, but log output contained no recognized high-confidence error signatures. ` +
        `Evidence shows non-zero exit code without definitive diagnostic messages. ` +
        `Categorized as Unknown with LOW match strength. Manual log inspection is recommended.`
      );
    }

    const primaryRule = topMatches[0].rule;
    const lineNumbers = topMatches
      .slice(0, 3)
      .map(m => `line ${m.lineNumber}`)
      .join(', ');

    // 1. What failed
    let whatFailed: string;
    switch (category) {
      case 'DEPENDENCY_ERROR':
        whatFailed = `Dependency resolution or package installation failed during job "${jobName}".`;
        break;
      case 'TEST_FAILURE':
        whatFailed = `Automated test suite execution failed during job "${jobName}".`;
        break;
      case 'BUILD_OR_COMPILATION':
        whatFailed = `Source compilation or build bundling failed during job "${jobName}".`;
        break;
      case 'LINT_OR_FORMATTING':
        whatFailed = `Code formatting or static linting checks failed during job "${jobName}".`;
        break;
      case 'DOCKER_BUILD':
        whatFailed = `Container image construction failed during job "${jobName}".`;
        break;
      case 'MISSING_CONFIGURATION':
        whatFailed = `Required environment variable, secret, or configuration file was missing during job "${jobName}".`;
        break;
      case 'PERMISSION_OR_AUTH':
        whatFailed = `Authentication credentials, permissions, or access tokens were denied during job "${jobName}".`;
        break;
      case 'NETWORK_OR_TIMEOUT':
        whatFailed = `Network connectivity or request timeout failure occurred during job "${jobName}".`;
        break;
      case 'RESOURCE_LIMIT':
        whatFailed = `Hardware or execution limits (memory, disk, or runtime duration) were exceeded during job "${jobName}".`;
        break;
      default:
        whatFailed = `Job "${jobName}" completed with failure conclusion.`;
    }

    // 2. What evidence supports the diagnosis
    const evidenceStatement = `Evidence detected: ${primaryRule.name} (${lineNumbers}).`;

    // 3. Why the category was selected
    let reasonStatement = `Categorized as ${categoryDisplayName} (${matchStrength} match strength, specificity: ${primaryRule.specificity}/100).`;

    // 4. What remains uncertain
    let uncertaintyStatement: string;
    if (isAmbiguous && competingCategoryDisplayName) {
      uncertaintyStatement = (
        `Note: Competing diagnostic signals for ${competingCategoryDisplayName} were also observed. ` +
        `Investigate whether ${categoryDisplayName.toLowerCase()} caused cascading downstream issues.`
      );
    } else if (matchStrength === 'HIGH') {
      uncertaintyStatement = `Diagnosis is supported by explicit error codes; verify root cause by reproducing locally.`;
    } else if (matchStrength === 'MEDIUM') {
      uncertaintyStatement = `Diagnosis is based on recognized patterns, but secondary factors or underlying script issues may contribute.`;
    } else {
      uncertaintyStatement = `Match confidence is limited; review surrounding log lines for complete context.`;
    }

    return `${whatFailed} ${evidenceStatement} ${reasonStatement} ${uncertaintyStatement}`;
  }
}

export const analyzerSummary = new AnalyzerSummary();
