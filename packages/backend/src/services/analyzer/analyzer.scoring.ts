import type { FailureCategory, MatchStrength, Severity } from '@deploypulse/shared';
import type { AnalysisRule, RuleMatch, CategoryScore, ScoringResult } from './analyzer.types.js';
import { ANALYZER_CONSTANTS } from './analyzer.constants.js';
import { getCategoryDisplayName } from './analyzer.utils.js';

export class AnalyzerScoring {
  /**
   * Evaluate log lines against registered rules to collect rule matches.
   */
  public matchRulesAgainstLines(
    lines: string[],
    rules: AnalysisRule[]
  ): RuleMatch[] {
    const matches: RuleMatch[] = [];

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const line = lines[lineIdx];
      const lineNumber = lineIdx + 1; // 1-indexed line numbers

      if (!line || line.trim().length === 0) {
        continue;
      }

      for (const rule of rules) {
        for (const pattern of rule.patterns) {
          if (pattern.test(line)) {
            matches.push({
              rule,
              lineNumber,
              lineContent: line,
              matchedPattern: pattern.source,
              contribution: rule.contribution || 'DIRECT'
            });
            // Stop testing further patterns for the same rule on this line
            break;
          }
        }
      }
    }

    return matches;
  }

  /**
   * Group matches by category and compute deterministic scores.
   * Specificity takes strong precedence over match frequency.
   */
  public computeCategoryScores(matches: RuleMatch[]): CategoryScore[] {
    const matchesByCategory = new Map<FailureCategory, RuleMatch[]>();

    for (const match of matches) {
      const cat = match.rule.category;
      const existing = matchesByCategory.get(cat) || [];
      existing.push(match);
      matchesByCategory.set(cat, existing);
    }

    const scores: CategoryScore[] = [];

    for (const category of ANALYZER_CONSTANTS.ALL_CATEGORIES) {
      const catMatches = matchesByCategory.get(category) || [];

      if (catMatches.length === 0) {
        scores.push({
          category,
          categoryDisplayName: getCategoryDisplayName(category),
          totalScore: 0,
          maxSpecificity: 0,
          matchCount: 0,
          matches: [],
          severity: 'LOW'
        });
        continue;
      }

      let maxSpecificity = 0;
      let highestSeverity: Severity = 'LOW';
      const severityRank: Record<Severity, number> = {
        CRITICAL: 4,
        HIGH: 3,
        MEDIUM: 2,
        LOW: 1
      };

      // Score distinct rules vs repeated rules
      const ruleMatchCounts = new Map<string, number>();
      let distinctScoreSum = 0;
      let repeatedScoreSum = 0;

      for (const m of catMatches) {
        const count = ruleMatchCounts.get(m.rule.id) || 0;
        ruleMatchCounts.set(m.rule.id, count + 1);

        if (m.rule.specificity > maxSpecificity) {
          maxSpecificity = m.rule.specificity;
        }

        if (severityRank[m.rule.severity] > severityRank[highestSeverity]) {
          highestSeverity = m.rule.severity;
        }

        if (count === 0) {
          distinctScoreSum += m.rule.specificity;
        } else {
          repeatedScoreSum += m.rule.specificity * ANALYZER_CONSTANTS.REPEATED_MATCH_WEIGHT;
        }
      }

      // Weighted score: 70% maxSpecificity anchor, 30% breadth of evidence
      const combinedScore = (maxSpecificity * 0.70) + (Math.min(distinctScoreSum + repeatedScoreSum, 100) * 0.30);
      const totalScore = Math.round(combinedScore * 100) / 100;

      scores.push({
        category,
        categoryDisplayName: getCategoryDisplayName(category),
        totalScore,
        maxSpecificity,
        matchCount: catMatches.length,
        matches: catMatches,
        severity: highestSeverity
      });
    }

    // Sort descending by score, breaking ties with maxSpecificity
    scores.sort((a, b) => {
      if (b.totalScore !== a.totalScore) {
        return b.totalScore - a.totalScore;
      }
      return b.maxSpecificity - a.maxSpecificity;
    });

    return scores;
  }

  /**
   * Determine winning category, match strength, ambiguity, and severity.
   */
  public evaluateScoring(scores: CategoryScore[]): ScoringResult {
    // If no scores or top score has no matches or only unknown rule with zero specificity
    const nonUnknownScores = scores.filter(s => s.category !== 'UNKNOWN' && s.totalScore > 0);

    if (nonUnknownScores.length === 0) {
      const unknownScore = scores.find(s => s.category === 'UNKNOWN');
      return {
        winningCategory: 'UNKNOWN',
        categoryDisplayName: getCategoryDisplayName('UNKNOWN'),
        matchStrength: 'LOW',
        severity: 'LOW',
        isAmbiguous: false,
        margin: 1.0,
        topScore: unknownScore?.totalScore || 0,
        categoryScores: scores
      };
    }

    const top = nonUnknownScores[0];
    const runnerUp = nonUnknownScores.length > 1 ? nonUnknownScores[1] : null;

    let margin = 1.0;
    let isAmbiguous = false;
    let competingCategory: FailureCategory | undefined;
    let competingCategoryDisplayName: string | undefined;

    if (runnerUp && runnerUp.totalScore > 0) {
      margin = (top.totalScore - runnerUp.totalScore) / top.totalScore;
      if (margin < ANALYZER_CONSTANTS.AMBIGUITY_MARGIN_THRESHOLD) {
        isAmbiguous = true;
        competingCategory = runnerUp.category;
        competingCategoryDisplayName = runnerUp.categoryDisplayName;
      }
    }

    // Determine initial match strength from score and specificity
    let matchStrength: MatchStrength = 'LOW';

    if (
      top.totalScore >= ANALYZER_CONSTANTS.HIGH_MATCH_SCORE_THRESHOLD &&
      top.maxSpecificity >= ANALYZER_CONSTANTS.HIGH_SPECIFICITY_MINIMUM
    ) {
      matchStrength = 'HIGH';
    } else if (
      top.totalScore >= ANALYZER_CONSTANTS.MEDIUM_MATCH_SCORE_THRESHOLD &&
      top.maxSpecificity >= ANALYZER_CONSTANTS.MEDIUM_SPECIFICITY_MINIMUM
    ) {
      matchStrength = 'MEDIUM';
    } else {
      matchStrength = 'LOW';
    }

    // If ambiguous (competing categories), reduce match strength to prevent false certainty
    if (isAmbiguous) {
      if (matchStrength === 'HIGH') {
        matchStrength = 'MEDIUM';
      } else if (matchStrength === 'MEDIUM') {
        matchStrength = 'LOW';
      }
    }

    return {
      winningCategory: top.category,
      categoryDisplayName: top.categoryDisplayName,
      matchStrength,
      severity: top.severity,
      isAmbiguous,
      competingCategory,
      competingCategoryDisplayName,
      margin: Math.round(margin * 100) / 100,
      topScore: top.totalScore,
      categoryScores: scores
    };
  }
}

export const analyzerScoring = new AnalyzerScoring();
