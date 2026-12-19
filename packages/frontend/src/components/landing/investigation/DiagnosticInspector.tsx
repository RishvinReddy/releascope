import React, { useState } from 'react';
import { ChevronDown, Copy, Check, AlertCircle } from 'lucide-react';
import type { DemoScenario, DemoDiagnostic, InvestigationTab } from './investigation-demo.data';

export interface DiagnosticInspectorProps {
  scenario: DemoScenario;
  diagnostic: DemoDiagnostic;
}

export const DiagnosticInspector: React.FC<DiagnosticInspectorProps> = ({
  scenario,
  diagnostic
}) => {
  const [activeTab, setActiveTab] = useState<InvestigationTab>('diff');
  const [evidenceOpen, setEvidenceOpen] = useState<boolean>(false);
  const [ruleOpen, setRuleOpen] = useState<boolean>(false);
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const handleCopy = async () => {
    const text =
      activeTab === 'diff'
        ? `${scenario.diffHeader}\n${scenario.diffLines.map((l) => `${l.type === 'del' ? '- ' : l.type === 'add' ? '+ ' : '  '}${l.content.replace(/^[-+]\s*/, '')}`).join('\n')}`
        : scenario.sanitizedLog.join('\n');

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyState('copied');
      } else {
        setCopyState('failed');
      }
    } catch {
      setCopyState('failed');
    }

    setTimeout(() => setCopyState('idle'), 1800);
  };

  return (
    <div className="ic-center-pane">
      {/* Diagnostic Inspector Header & Rule Button */}
      <div className="ic-inspector-meta">
        <span className="lp-badge lp-badge-blue">DETERMINISTIC ANALYSIS ENGINE</span>
        <button
          type="button"
          className="ic-inline-btn"
          aria-expanded={ruleOpen}
          onClick={() => setRuleOpen((prev) => !prev)}
        >
          <span>RULE: {diagnostic.ruleId}</span>
          <ChevronDown
            size={12}
            style={{ transform: ruleOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms ease' }}
            aria-hidden="true"
          />
        </button>
      </div>

      {ruleOpen && (
        <div className="ic-inspector-card" style={{ padding: '10px 14px', fontSize: 13 }}>
          <strong className="lp-mono" style={{ fontSize: 11.5 }}>{diagnostic.ruleId}:</strong>{' '}
          <span className="lp-type-body" style={{ fontSize: 14 }}>{diagnostic.ruleSummary}</span>
        </div>
      )}

      {/* Diagnostic Finding Summary Card */}
      <div className="ic-inspector-card">
        <h2 className="lp-card-title" style={{ marginBottom: 6 }}>
          {diagnostic.title}
          {diagnostic.filePath ? (
            <>
              {' '}in <span className="lp-mono" style={{ fontSize: 14 }}>{diagnostic.filePath}{diagnostic.lineNumber ? `:${diagnostic.lineNumber}` : ''}</span>
            </>
          ) : null}
        </h2>
        <p className="lp-card-text" style={{ fontSize: 15, marginBottom: 8 }}>
          {diagnostic.description}
        </p>
        <div className="lp-mono" style={{ fontSize: 12, color: 'var(--lp-text-secondary)' }}>
          <div>EXPECTED: {diagnostic.expectedBehavior}</div>
          <div>OBSERVED: {diagnostic.observedBehavior}</div>
        </div>

        <div style={{ marginTop: 10 }}>
          <button
            type="button"
            className="ic-inline-btn"
            aria-expanded={evidenceOpen}
            onClick={() => setEvidenceOpen((prev) => !prev)}
          >
            <span>{evidenceOpen ? 'Hide diagnostic evidence' : 'Inspect diagnostic evidence'}</span>
            <ChevronDown
              size={12}
              style={{ transform: evidenceOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms ease' }}
              aria-hidden="true"
            />
          </button>
        </div>

        {evidenceOpen && (
          <div className="ic-evidence-drawer" role="region" aria-label="Supporting diagnostic evidence">
            {diagnostic.evidence.map((line) => (
              <div key={line}>• {line}</div>
            ))}
          </div>
        )}
      </div>

      {/* Directional Diff & Sanitized CI Log Viewer */}
      <div className="ic-code-viewer">
        <div className="lp-ws-toolbar-mini" style={{ marginBottom: 10 }}>
          <div
            className="lp-scenario-switcher"
            role="tablist"
            aria-label="Evidence code and log tabs"
            style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.16)' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'diff'}
              className={`lp-scenario-pill${activeTab === 'diff' ? ' active' : ''}`}
              style={activeTab !== 'diff' ? { color: '#D1D5DB' } : undefined}
              onClick={() => setActiveTab('diff')}
            >
              Directional Diff
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'log'}
              className={`lp-scenario-pill${activeTab === 'log' ? ' active' : ''}`}
              style={activeTab !== 'log' ? { color: '#D1D5DB' } : undefined}
              onClick={() => setActiveTab('log')}
            >
              Sanitized CI Log
            </button>
          </div>

          <button
            type="button"
            className="lp-copy-btn"
            onClick={() => void handleCopy()}
            aria-label={activeTab === 'diff' ? 'Copy directional diff' : 'Copy sanitized CI log'}
          >
            {copyState === 'copied' ? (
              <>
                <Check size={12} aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : copyState === 'failed' ? (
              <>
                <AlertCircle size={12} aria-hidden="true" />
                <span>Clipboard unavailable</span>
              </>
            ) : (
              <>
                <Copy size={12} aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        {activeTab === 'diff' ? (
          <div role="tabpanel" aria-label="Directional diff viewer">
            <div style={{ color: '#9CA3AF', marginBottom: 6 }}>{scenario.diffHeader}</div>
            {scenario.diffLines.map((line, idx) => {
              const isHighlighted = highlightedLine === idx;
              const prefix = line.type === 'del' ? '-' : line.type === 'add' ? '+' : ' ';
              const lineColor =
                line.type === 'del' ? '#FCA5A5' : line.type === 'add' ? '#6EE7B7' : '#D1D5DB';
              return (
                <div
                  key={`${line.type}-${idx}`}
                  role="button"
                  tabIndex={0}
                  className={`ic-code-line${isHighlighted ? ' highlighted' : ''}`}
                  style={{ color: lineColor }}
                  onClick={() => setHighlightedLine(isHighlighted ? null : idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setHighlightedLine(isHighlighted ? null : idx);
                    }
                  }}
                >
                  <span className="ic-line-gutter">{line.lineNumber ?? ''}</span>
                  <span>
                    {prefix} {line.content.replace(/^[-+]\s*/, '')}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div role="tabpanel" aria-label="Sanitized CI log viewer">
            <div style={{ color: '#9CA3AF', marginBottom: 6 }}>
              [ILLUSTRATIVE SANITIZED OUTPUT — CREDENTIALS REDACTED]
            </div>
            {scenario.sanitizedLog.map((line) => (
              <div
                key={line}
                style={{ color: line.includes('FAIL') || line.includes('error') ? '#FCA5A5' : '#D1D5DB' }}
              >
                {line}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
