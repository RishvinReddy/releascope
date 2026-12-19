import type { AnalysisResult } from '@deploypulse/shared';
import type { ProcessedJobLog, AnalysisRule } from './analyzer.types.js';
import { ALL_ANALYSIS_RULES } from './rules/index.js';
import { analyzerScoring, AnalyzerScoring } from './analyzer.scoring.js';
import { analyzerEvidence, AnalyzerEvidence } from './analyzer.evidence.js';
import { analyzerSummary, AnalyzerSummary } from './analyzer.summary.js';
import { analyzerRecommendations, AnalyzerRecommendations } from './analyzer.recommendations.js';
import { generateAnalysisId } from './analyzer.utils.js';

export class AnalyzerEngine {
  constructor(
    private readonly rules: AnalysisRule[] = ALL_ANALYSIS_RULES,
    private readonly scoring: AnalyzerScoring = analyzerScoring,
    private readonly evidenceExtractor: AnalyzerEvidence = analyzerEvidence,
    private readonly summaryGenerator: AnalyzerSummary = analyzerSummary,
    private readonly recommendationsGenerator: AnalyzerRecommendations = analyzerRecommendations
  ) {}

  /**
   * Analyze a sanitized ProcessedJobLog to determine the root failure category,
   * match strength, supporting evidence, deterministic summary, and recommendations.
   */
  public analyzeJobLog(
    processedLog: ProcessedJobLog,
    extraMetadata?: {
      workflowName?: string;
      branch?: string;
      commitSha?: string;
      htmlUrl?: string;
    }
  ): AnalysisResult {
    const rawContent = processedLog.sanitizedContent || '';
    const lines = rawContent.split('\n');

    // Step 1: Match all rules against log lines
    const matches = this.scoring.matchRulesAgainstLines(lines, this.rules);

    // Step 2: Calculate scores per category and rank
    const categoryScores = this.scoring.computeCategoryScores(matches);

    // Step 3: Determine winning category, match strength, ambiguity, and severity
    const scoringResult = this.scoring.evaluateScoring(categoryScores);

    // Step 4: Extract deduplicated, bounded evidence lines
    const evidence = this.evidenceExtractor.extractEvidence(
      scoringResult.winningCategory,
      matches
    );

    // Step 5: Generate deterministic summary
    const winningScore = categoryScores.find(s => s.category === scoringResult.winningCategory);
    const summary = this.summaryGenerator.generateSummary({
      category: scoringResult.winningCategory,
      categoryDisplayName: scoringResult.categoryDisplayName,
      matchStrength: scoringResult.matchStrength,
      severity: scoringResult.severity,
      isAmbiguous: scoringResult.isAmbiguous,
      competingCategoryDisplayName: scoringResult.competingCategoryDisplayName,
      topMatches: winningScore?.matches || [],
      totalLines: lines.length,
      jobName: processedLog.jobName
    });

    // Step 6: Generate investigative recommendations
    const recommendations = this.recommendationsGenerator.generateRecommendations(
      scoringResult.winningCategory,
      matches
    );

    // Step 7: Build final AnalysisResult data contract
    const analysisId = generateAnalysisId();
    const nowIso = new Date().toISOString();

    return {
      id: analysisId,
      repoOwner: processedLog.repoOwner,
      repoName: processedLog.repoName,
      runId: processedLog.runId,
      jobId: processedLog.jobId,
      workflowName: extraMetadata?.workflowName || `${processedLog.repoName}-ci`,
      branch: extraMetadata?.branch || 'main',
      commitSha: extraMetadata?.commitSha || 'unknown',
      jobName: processedLog.jobName,
      failureCategory: scoringResult.winningCategory,
      categoryDisplayName: scoringResult.categoryDisplayName,
      severity: scoringResult.severity,
      matchStrength: scoringResult.matchStrength,
      summary,
      evidence,
      recommendations,
      createdAt: nowIso,
      isLogTruncated: processedLog.isTruncated,
      htmlUrl:
        extraMetadata?.htmlUrl ||
        `https://github.com/${processedLog.repoOwner}/${processedLog.repoName}/actions/runs/${processedLog.runId}/job/${processedLog.jobId}`
    };
  }
}

export const analyzerEngine = new AnalyzerEngine();
