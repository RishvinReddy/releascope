import type { EvidenceSnippet, FailureCategory } from '@deploypulse/shared';
import type { RuleMatch } from './analyzer.types.js';
import { ANALYZER_CONSTANTS } from './analyzer.constants.js';
import { truncateEvidenceLine } from './analyzer.utils.js';

export class AnalyzerEvidence {
  /**
   * Extract, deduplicate, and bound supporting evidence snippets from rule matches.
   * Prioritizes direct high-specificity evidence over generic supporting lines.
   */
  public extractEvidence(
    winningCategory: FailureCategory,
    matches: RuleMatch[],
    maxCount: number = ANALYZER_CONSTANTS.MAX_EVIDENCE_COUNT
  ): EvidenceSnippet[] {
    // Filter matches for the winning category, plus high-specificity supporting signals
    const categoryMatches = matches.filter(m => m.rule.category === winningCategory);

    // If no category-specific matches (e.g. UNKNOWN), fall back to any available matches
    const pool = categoryMatches.length > 0 ? categoryMatches : matches;

    // Deduplicate by line number, retaining the highest-specificity rule match for that line
    const bestMatchByLine = new Map<number, RuleMatch>();

    for (const match of pool) {
      const existing = bestMatchByLine.get(match.lineNumber);
      if (!existing || match.rule.specificity > existing.rule.specificity) {
        bestMatchByLine.set(match.lineNumber, match);
      }
    }

    // Sort distinct line matches by specificity descending to prioritize strongest diagnostics
    const candidateMatches = Array.from(bestMatchByLine.values()).sort((a, b) => {
      // Direct evidence comes before supporting evidence
      if (a.contribution !== b.contribution) {
        return a.contribution === 'DIRECT' ? -1 : 1;
      }
      return b.rule.specificity - a.rule.specificity;
    });

    // Take up to maxCount items
    const selectedMatches = candidateMatches.slice(0, maxCount);

    // Re-sort selected evidence by lineNumber ascending for natural diagnostic reading order
    selectedMatches.sort((a, b) => a.lineNumber - b.lineNumber);

    return selectedMatches.map(m => {
      const { text, isTruncated } = truncateEvidenceLine(m.lineContent);
      return {
        lineNumber: m.lineNumber,
        content: text,
        matchedPattern: m.rule.name,
        ruleId: m.rule.id,
        category: m.rule.category,
        contribution: m.contribution,
        isTruncated
      };
    });
  }
}

export const analyzerEvidence = new AnalyzerEvidence();
