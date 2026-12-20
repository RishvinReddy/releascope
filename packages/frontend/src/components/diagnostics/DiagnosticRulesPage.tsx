import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  TerminalSquare,
  Layers,
  Cpu,
  ChevronDown,
  ChevronUp,
  RefreshCw
} from 'lucide-react';
import {
  fetchDiagnosticRulesRegistry,
  type DiagnosticRuleMetadata,
  type DiagnosticRulesRegistryResponse
} from '../../config/api';
import { DIAGNOSTIC_RULE_CATEGORIES } from '../../config/diagnosticRules';
import './diagnostic-rules.css';

export const DiagnosticRulesPage: React.FC = () => {
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
  const [registry, setRegistry] = useState<DiagnosticRulesRegistryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Rule browser filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);

  const loadRegistry = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDiagnosticRulesRegistry();
      setRegistry(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load diagnostic rule registry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRegistry();
  }, []);

  const rules: DiagnosticRuleMetadata[] = registry?.rules || [];

  const filteredRules = rules.filter((r) => {
    if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
    if (severityFilter !== 'ALL' && r.matchStrength !== severityFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.id.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="workspace-view editorial-workspace dr-shell" role="main" aria-label="Diagnostic Rules and Methodology">
      {/* 1. Editorial Header & KPIs */}
      <section className="dr-header-card">
        <div className="dr-header-top">
          <div>
            <div className="dr-eyebrow">RELEASCOPE / DETERMINISTIC DIAGNOSTICS</div>
            <div className="dr-title-row">
              <h1 className="dr-title">Diagnostic Methodology &amp; 47-Rule Architecture</h1>
              <span className="dr-pill">Read-Only Ground Truth</span>
            </div>
            <p className="dr-subtitle">
              Releascope uses a transparent, deterministic rule-based engine rather than opaque black-box scoring or hallucinated summaries. Every diagnosis maps directly to verified runner log evidence with exact line numbers and deterministic rule IDs.
            </p>
          </div>

          <button
            type="button"
            className="ha-btn"
            onClick={() => void loadRegistry()}
            disabled={loading}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
            <span>Refresh Registry</span>
          </button>
        </div>

        <div className="dr-kpi-grid">
          <div className="dr-kpi-card">
            <div className="dr-kpi-label">
              <TerminalSquare size={13} aria-hidden="true" /> REGISTERED RULES
            </div>
            <div className="dr-kpi-value">{registry?.totalRules ?? 47}</div>
            <div className="dr-kpi-sub">Active deterministic rules</div>
          </div>

          <div className="dr-kpi-card">
            <div className="dr-kpi-label">
              <Layers size={13} aria-hidden="true" /> FAILURE DOMAINS
            </div>
            <div className="dr-kpi-value">{DIAGNOSTIC_RULE_CATEGORIES.length}</div>
            <div className="dr-kpi-sub">Structured CI/CD categories</div>
          </div>

          <div className="dr-kpi-card">
            <div className="dr-kpi-label">
              <ShieldCheck size={13} aria-hidden="true" /> EVIDENCE MODEL
            </div>
            <div className="dr-kpi-value">Line-Numbered</div>
            <div className="dr-kpi-sub">Secrets redacted pre-match</div>
          </div>

          <div className="dr-kpi-card">
            <div className="dr-kpi-label">
              <Cpu size={13} aria-hidden="true" /> POLICY AUTHORITY
            </div>
            <div className="dr-kpi-value">Deterministic</div>
            <div className="dr-kpi-sub">Overrides optimistic LLM output</div>
          </div>
        </div>
      </section>

      {/* 2. 3-Stage Diagnosis Pipeline */}
      <section className="dr-pipeline-strip" aria-label="Deterministic Diagnosis Pipeline">
        <div className="dr-stage-card">
          <div className="dr-stage-num">01 · SANITIZATION</div>
          <h2 className="dr-stage-title">Credential Redaction</h2>
          <p className="dr-stage-desc">
            GitHub PATs, bearer tokens, private keys, and environment secrets are redacted from raw runner logs before rule evaluation.
          </p>
        </div>
        <div className="dr-stage-card">
          <div className="dr-stage-num">02 · SPECIFICITY RANKING</div>
          <h2 className="dr-stage-title">47-Rule Pattern Engine</h2>
          <p className="dr-stage-desc">
            Matches are scored by rule specificity (0–100) and severity so high-precision compiler/test errors outrank generic exit codes.
          </p>
        </div>
        <div className="dr-stage-card">
          <div className="dr-stage-num">03 · ASSURANCE GATE</div>
          <h2 className="dr-stage-title">Evidence-Backed Decisions</h2>
          <p className="dr-stage-desc">
            Deterministic CI failures override optimistic AI summaries, ensuring release gates remain reproducible and auditable.
          </p>
        </div>
      </section>

      {/* 3. 10 Failure Domains */}
      <section className="dr-section-card" aria-labelledby="dr-domains-heading">
        <div className="dr-section-head">
          <div>
            <h2 id="dr-domains-heading" className="dr-section-title">10 Deterministic Failure Domains</h2>
            <p className="dr-section-desc">
              Click any domain card to inspect its detection scope and filter rules below.
            </p>
          </div>
        </div>

        <div className="dr-cats-grid">
          {DIAGNOSTIC_RULE_CATEGORIES.map((cat) => {
            const isExp = expandedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                className={`dr-cat-card${isExp ? ' active' : ''}`}
                aria-expanded={isExp}
                onClick={() => setExpandedCategoryId(isExp ? null : cat.id)}
              >
                <div className="dr-cat-top">
                  <h3 className="dr-cat-title">{cat.title}</h3>
                  {isExp ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>
                <p className="dr-cat-desc">{cat.desc}</p>
                {isExp && (
                  <div className="dr-cat-detail">
                    {cat.rules.map((ruleLabel) => (
                      <div key={ruleLabel}>• {ruleLabel}</div>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Live 47-Rule Registry Browser */}
      <section className="dr-section-card" aria-labelledby="dr-registry-heading">
        <div className="dr-section-head">
          <div>
            <h2 id="dr-registry-heading" className="dr-section-title">Registered Rule Catalog</h2>
            <p className="dr-section-desc">
              Live read-only inspection of every active diagnostic rule, specificity score, and remediation guidance.
            </p>
          </div>
          <span className="dr-pill">Showing {filteredRules.length} of {rules.length} rules</span>
        </div>

        <div className="dr-toolbar">
          <div className="dr-toolbar-group">
            <input
              type="search"
              className="dr-input"
              aria-label="Search diagnostic rules"
              placeholder="Search rule ID, name, or keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <select
              className="dr-input"
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="ALL">All Categories ({rules.length})</option>
              {Object.entries(registry?.byCategory || {}).map(([cat, count]) => (
                <option key={cat} value={cat}>{cat} ({count})</option>
              ))}
            </select>

            <select
              className="dr-input"
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>

        {error ? (
          <div style={{ padding: '16px', borderRadius: 8, background: '#FEF2F2', color: '#B91C1C', fontFamily: '"Courier New", Courier, monospace', fontSize: 13 }} role="alert">
            {error}
          </div>
        ) : loading ? (
          <div style={{ padding: '24px', textAlign: 'center', fontFamily: '"Courier New", Courier, monospace', fontSize: 13, color: '#526077' }}>
            Loading 47-rule diagnostic catalog...
          </div>
        ) : (
          <div className="dr-rules-grid">
            {filteredRules.map((rule) => {
              const isOpen = expandedRuleId === rule.id;
              return (
                <article key={rule.id} className="dr-rule-card">
                  <div className="dr-rule-meta">
                    <span className="dr-rule-id">{rule.id}</span>
                    <span style={{ color: '#526077' }}>
                      {rule.matchStrength} · Specificity {rule.specificity}/100 · {rule.patternsCount} pattern(s)
                    </span>
                  </div>
                  <h3 className="dr-rule-name">{rule.name}</h3>
                  <p className="dr-rule-desc">{rule.description}</p>

                  {rule.recommendations && rule.recommendations.length > 0 && (
                    <>
                      <button
                        type="button"
                        className="dr-rule-toggle"
                        aria-expanded={isOpen}
                        onClick={() => setExpandedRuleId(isOpen ? null : rule.id)}
                      >
                        {isOpen ? 'Hide Remediation Guidance ▲' : `View Remediation Guidance (${rule.recommendations.length}) ▼`}
                      </button>
                      {isOpen && (
                        <ol className="dr-rule-recs">
                          {rule.recommendations.map((rec, idx) => (
                            <li key={idx}>{rec}</li>
                          ))}
                        </ol>
                      )}
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
