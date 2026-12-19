import React from 'react';
import { GitCompare, FileCode, ArrowRight } from 'lucide-react';
import type { AiCommitAnalysis } from '@deploypulse/shared';

interface Props {
  analysis: AiCommitAnalysis;
}

export const DirectionalDiffSection: React.FC<Props> = ({ analysis }) => {
  const directionalDiff = analysis.directionalDiff;
  const files = directionalDiff?.files || [];

  return (
    <div className="gt-section-card" data-testid="directional-diff-section">
      <div className="gt-section-header">
        <div className="gt-provenance-tag tag-directional">
          <GitCompare size={13} />
          <span>Section E: Directional Code Comparison (Deterministic Diff Grounding)</span>
        </div>
        <div className="gt-header-right">
          <span className="gt-provenance-sub">
            Anti-Inversion Grounding Layer
          </span>
        </div>
      </div>

      <div className="gt-section-intro">
        <p>
          Deterministic comparison parsed by <code>DirectionalDiffGrounder</code>.
          Rigidly separates pre-existing working code from newly introduced modifications to prevent small-model diff inversion.
        </p>
      </div>

      {files.length === 0 ? (
        <div className="gt-empty-diff">
          <span>No file modifications detected in commit diff payload.</span>
        </div>
      ) : (
        <div className="gt-files-diff-list">
          {files.map((file, fIdx) => (
            <div key={fIdx} className="gt-file-diff-card">
              <div className="gt-file-header">
                <div className="gt-file-name-row">
                  <FileCode size={14} className="text-indigo" />
                  <span className="gt-file-path font-mono">{file.newPath}</span>
                  <span className="gt-change-badge">Status: {file.changeType.toUpperCase()}</span>
                </div>
              </div>

              {/* Operator Deltas Highlight Banner */}
              {file.allOperatorDeltas && file.allOperatorDeltas.length > 0 && (
                <div className="gt-operator-deltas-banner" data-testid="operator-delta-highlight">
                  <div className="gt-delta-title">
                    <span>Detected Operator Mutation:</span>
                  </div>
                  <div className="gt-delta-pill-row">
                    {file.allOperatorDeltas.map((od, odIdx) => (
                      <div key={odIdx} className="gt-operator-pill">
                        <span className="gt-op-prev">
                          Previous Operator: <code>{od.previousOperator}</code> ({od.previousOperator === '^' ? 'Bitwise XOR' : od.previousOperator})
                        </span>
                        <ArrowRight size={14} className="gt-op-arrow" />
                        <span className="gt-op-intro">
                          Introduced Operator: <code>{od.introducedOperator}</code> ({od.introducedOperator === '+' ? 'Arithmetic addition' : od.introducedOperator})
                        </span>
                        <span className="gt-op-desc">• {od.description}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Side-by-Side / Stacked Hunk Comparative Grid */}
              <div className="gt-hunks-container">
                {file.hunks.map((hunk, hIdx) => (
                  <div key={hIdx} className="gt-hunk-block">
                    <div className="gt-hunk-header font-mono">
                      <span>Hunk #{hIdx + 1}: {hunk.header} (Line {hunk.newStart})</span>
                    </div>

                    <div className="gt-comparison-grid">
                      {/* Left Column: Previous Baseline Code */}
                      <div className="gt-code-col col-previous">
                        <div className="gt-col-header">
                          <span className="col-indicator ind-prev">-</span>
                          <span>PREVIOUS CODE (Baseline before this commit — lines marked &apos;-&apos; in git patch)</span>
                        </div>
                        <div className="gt-code-content">
                          {hunk.previousCode.length === 0 ? (
                            <span className="gt-no-lines">(No removed lines)</span>
                          ) : (
                            hunk.previousCode.map((line, lIdx) => (
                              <div key={lIdx} className="gt-code-line line-removed">
                                <span className="gt-code-lineno">{hunk.oldStart + lIdx}</span>
                                <code className="gt-code-text font-mono">
                                  {line.includes('^') ? (
                                    <>
                                      {line.split('^').map((part, i, arr) => (
                                        <React.Fragment key={i}>
                                          {part}
                                          {i < arr.length - 1 && (
                                            <span className="gt-highlight-prev-op" title="Baseline Bitwise XOR operator (^)">^</span>
                                          )}
                                        </React.Fragment>
                                      ))}
                                    </>
                                  ) : (
                                    line
                                  )}
                                </code>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Right Column: Introduced Code */}
                      <div className="gt-code-col col-introduced">
                        <div className="gt-col-header">
                          <span className="col-indicator ind-intro">+</span>
                          <span>INTRODUCED CODE (New code added by this commit — lines marked &apos;+&apos; in git patch)</span>
                        </div>
                        <div className="gt-code-content">
                          {hunk.introducedCode.length === 0 ? (
                            <span className="gt-no-lines">(No added lines)</span>
                          ) : (
                            hunk.introducedCode.map((line, lIdx) => (
                              <div key={lIdx} className="gt-code-line line-added">
                                <span className="gt-code-lineno">{hunk.newStart + lIdx}</span>
                                <code className="gt-code-text font-mono">
                                  {line.includes('+') ? (
                                    <>
                                      {line.split('+').map((part, i, arr) => (
                                        <React.Fragment key={i}>
                                          {part}
                                          {i < arr.length - 1 && (
                                            <span className="gt-highlight-intro-op" title="Defective Arithmetic addition operator (+)">+</span>
                                          )}
                                        </React.Fragment>
                                      ))}
                                    </>
                                  ) : (
                                    line
                                  )}
                                </code>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

