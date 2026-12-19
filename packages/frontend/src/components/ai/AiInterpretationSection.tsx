import React from 'react';
import { Cpu, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';
import type { AiCommitAnalysis } from '@deploypulse/shared';

interface Props {
  analysis: AiCommitAnalysis;
}

export const AiInterpretationSection: React.FC<Props> = ({ analysis }) => {
  return (
    <div className="gt-section-card" data-testid="ai-interpretation-section">
      <div className="gt-section-header">
        <div className="gt-provenance-tag tag-ai">
          <Sparkles size={13} />
          <span>Section D: AI-Generated Interpretation (Qwen2.5-Coder 3B Local LLM)</span>
        </div>
        <div className="gt-header-right">
          <span className="gt-ai-disclaimer-pill">
            <AlertCircle size={12} />
            <span>Subjective LLM Inference • Not Verified GitHub Fact</span>
          </span>
        </div>
      </div>

      {/* Summary Box */}
      <div className="gt-ai-summary-card">
        <div className="gt-ai-summary-header">
          <Cpu size={14} className="text-indigo" />
          <span className="gt-ai-summary-title">Commit Semantic Overview</span>
          <div className="gt-change-types">
            {analysis.commitSummary.changeType.map((ct, idx) => (
              <span key={idx} className="gt-type-pill">{ct.toUpperCase()}</span>
            ))}
          </div>
        </div>
        <h3 className="gt-ai-title">{analysis.commitSummary.title}</h3>
        <p className="gt-ai-description">{analysis.commitSummary.description}</p>
      </div>

      {/* Functional Changes Impact List */}
      {analysis.functionalChanges.length > 0 && (
        <div className="gt-functional-block">
          <div className="gt-sub-header">Functional Component Impact ({analysis.functionalChanges.length})</div>
          <div className="gt-functional-list">
            {analysis.functionalChanges.map((change, idx) => (
              <div key={idx} className="gt-functional-card">
                <span className={`gt-impact-tag impact-${change.impact.toLowerCase()}`}>
                  {change.impact}
                </span>
                <span className="gt-func-area">{change.area}:</span>
                <span className="gt-func-summary">{change.summary}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI Findings List */}
      <div className="gt-ai-findings-block">
        <div className="gt-sub-header">
          AI Semantic Code Review Findings ({analysis.findings.length})
        </div>

        {analysis.findings.length === 0 ? (
          <div className="gt-empty-findings">
            <CheckCircle2 size={16} className="text-success" />
            <span>Model identified zero static defects in modified code diffs.</span>
          </div>
        ) : (
          <div className="gt-findings-cards-list">
            {analysis.findings.map((f) => (
              <div key={f.id} className="gt-finding-card" data-testid={`finding-card-${f.id}`}>
                <div className="gt-finding-header">
                  <div className="gt-finding-tags">
                    <span className={`gt-badge badge-sev-${f.severity.toLowerCase()}`}>
                      {f.severity}
                    </span>
                    <span className="gt-badge badge-category">
                      {f.category.toUpperCase()}
                    </span>
                    <span className="gt-badge badge-confidence" title="Model Semantic Confidence: Subjective heuristic score from LLM, not a statistically calibrated probability.">
                      CONFIDENCE: {f.confidence} (Subjective Heuristic)
                    </span>
                  </div>
                  <div className="gt-finding-loc font-mono">
                    {f.filePath}{f.lineStart ? `:${f.lineStart}` : ''}
                  </div>
                </div>

                <h4 className="gt-finding-title">{f.title}</h4>

                <p className="gt-finding-explanation">{f.explanation}</p>

                {f.whyItMatters && (
                  <div className="gt-why-it-matters">
                    <strong>Operational Impact:</strong> {f.whyItMatters}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Architectural Alignment Review */}
      {analysis.architectureReview && (
        <div className="gt-architecture-box">
          <div className="gt-arch-header">
            <span>Architectural Alignment Assessment</span>
          </div>
          <p className="gt-arch-desc">{analysis.architectureReview.assessment}</p>
          {analysis.architectureReview.concerns && analysis.architectureReview.concerns.length > 0 && (
            <div className="gt-arch-concerns">
              <strong>Architectural Concerns:</strong>
              <ul>
                {analysis.architectureReview.concerns.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

