import React, { useState } from 'react';
import {
  Copy,
  Check,
  Info,
  Lightbulb,
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
  Code2,
  GitMerge
} from 'lucide-react';
import type {
  GuideArticle,
  GuideCallout,
  GuideCodeSnippet,
  GuideDiagram,
  GuideTable,
  GuideApiEndpoint
} from '../../data/documentation/guideTypes';

/* ── Lightweight Syntax Highlighting (Zero-dependency, Courier New) ── */
function highlightLine(line: string, language: string): React.ReactNode {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#') || trimmed.startsWith('//')) {
    return <span className="doc-tok-comment">{line}</span>;
  }

  if (language === 'json') {
    const keyMatch = line.match(/^(\s*)("[^"]+")(\s*:\s*)(.*)$/);
    if (keyMatch) {
      return (
        <>
          {keyMatch[1]}
          <span className="doc-tok-key">{keyMatch[2]}</span>
          {keyMatch[3]}
          <span className="doc-tok-val">{keyMatch[4]}</span>
        </>
      );
    }
  }

  if (language === 'env' || language === 'bash') {
    const eqIdx = line.indexOf('=');
    if (eqIdx > 0 && /^[A-Z0-9_]+$/.test(line.slice(0, eqIdx).trim())) {
      return (
        <>
          <span className="doc-tok-key">{line.slice(0, eqIdx)}</span>=
          <span className="doc-tok-val">{line.slice(eqIdx + 1)}</span>
        </>
      );
    }
  }

  if (language === 'http') {
    const httpMatch = line.match(/^(GET|POST|PUT|PATCH|DELETE)\s+(\S+)(.*)$/);
    if (httpMatch) {
      return (
        <>
          <span className="doc-tok-method">{httpMatch[1]}</span>{' '}
          <span className="doc-tok-key">{httpMatch[2]}</span>
          {httpMatch[3]}
        </>
      );
    }
  }

  return line;
}

export const CodeBlock: React.FC<{
  snippet: GuideCodeSnippet;
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string, text: string) => void;
}> = ({ snippet, copyKey, copiedKey, onCopy }) => {
  const lines = snippet.code.split('\n');
  const isCopied = copiedKey === copyKey;

  return (
    <div className="ug-code-card">
      <div className="ug-code-head">
        <span>
          {snippet.label} · {snippet.language}
        </span>
        <button
          type="button"
          className="ug-copy-btn"
          onClick={() => onCopy(copyKey, snippet.code)}
          aria-label={`Copy ${snippet.label}`}
        >
          {isCopied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
          <span>{isCopied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="ug-code-pre">
        <code>
          {lines.map((line, i) => (
            <div key={i} className="doc-code-line">
              {highlightLine(line, snippet.language)}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
};

export const Callout: React.FC<{ callout: GuideCallout }> = ({ callout }) => {
  const Icon =
    callout.type === 'security'
      ? ShieldCheck
      : callout.type === 'warning'
        ? AlertTriangle
        : callout.type === 'tip'
          ? Lightbulb
          : Info;

  return (
    <div className={`ug-callout ${callout.type}`} role="note">
      <div className="ug-callout-head">
        <Icon size={14} aria-hidden="true" />
        <span>{callout.title}</span>
      </div>
      <p className="ug-callout-body">{callout.text}</p>
    </div>
  );
};

export const Warning: React.FC<{ title: string; text: string }> = ({ title, text }) => (
  <Callout callout={{ type: 'warning', title, text }} />
);

export const SecurityNotice: React.FC<{ title: string; text: string }> = ({ title, text }) => (
  <Callout callout={{ type: 'security', title, text }} />
);

export const InfoCard: React.FC<{ title: string; text: string }> = ({ title, text }) => (
  <Callout callout={{ type: 'note', title, text }} />
);

export const StepList: React.FC<{ steps: string[] }> = ({ steps }) => (
  <ol className="ug-steps">
    {steps.map((step, i) => (
      <li key={i}>{step}</li>
    ))}
  </ol>
);

export const ParameterTable: React.FC<{ table: GuideTable }> = ({ table }) => (
  <div className="doc-table-wrap">
    {table.title && <div className="doc-table-title">{table.title}</div>}
    <table className="doc-table">
      <thead>
        <tr>
          {table.columns.map((col, idx) => (
            <th key={idx}>{col}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, rIdx) => (
          <tr key={rIdx}>
            {row.map((cell, cIdx) => (
              <td key={cIdx}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const MermaidDiagram: React.FC<{
  diagram: GuideDiagram;
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string, text: string) => void;
}> = ({ diagram, copyKey, copiedKey, onCopy }) => {
  const [showSource, setShowSource] = useState(false);

  const generatedSource =
    diagram.mermaidSource ||
    [
      `flowchart ${diagram.direction || 'LR'}`,
      ...diagram.nodes.map((n, i) => `  N${i + 1}["${n.title}: ${n.detail}"]`),
      ...diagram.nodes.slice(0, -1).map((_, i) => `  N${i + 1} --> N${i + 2}`)
    ].join('\n');

  return (
    <div className="ug-diagram">
      <div className="doc-diagram-head">
        <div className="ug-diagram-title" style={{ marginBottom: 0 }}>
          <GitMerge size={12} style={{ marginRight: 6, verticalAlign: '-1px' }} aria-hidden="true" />
          {diagram.title}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="doc-diagram-btn"
            onClick={() => setShowSource((v) => !v)}
          >
            <Code2 size={11} aria-hidden="true" />
            <span>{showSource ? 'Diagram' : 'Mermaid'}</span>
          </button>
          <button
            type="button"
            className="doc-diagram-btn"
            onClick={() => onCopy(copyKey, generatedSource)}
          >
            {copiedKey === copyKey ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
            <span>{copiedKey === copyKey ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {showSource ? (
        <pre className="ug-code-pre" style={{ borderRadius: 8, marginTop: 10 }}>
          <code>{generatedSource}</code>
        </pre>
      ) : (
        <div className={`ug-diagram-grid${diagram.direction === 'TD' ? ' vertical' : ''}`}>
          {diagram.nodes.map((node, i) => (
            <React.Fragment key={i}>
              <div className={`ug-diagram-node ${node.tone || 'neutral'}`}>
                <div className="doc-node-step">0{i + 1}</div>
                <strong>{node.title}</strong>
                <span>{node.detail}</span>
              </div>
              {i < diagram.nodes.length - 1 && (
                <div className="doc-diagram-connector" aria-hidden="true">
                  <ArrowRight size={14} />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      )}

      {diagram.caption && <p className="doc-diagram-caption">{diagram.caption}</p>}
    </div>
  );
};

export const ApiEndpoint: React.FC<{
  endpoint: GuideApiEndpoint;
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string, text: string) => void;
}> = ({ endpoint, copyKey, copiedKey, onCopy }) => {
  const methodClass = endpoint.method.toLowerCase();
  return (
    <div className="doc-endpoint-card">
      <div className="doc-endpoint-head">
        <span className={`doc-method-badge ${methodClass}`}>{endpoint.method}</span>
        <code className="doc-endpoint-path">{endpoint.path}</code>
        {endpoint.auth && <span className="doc-endpoint-auth">{endpoint.auth}</span>}
      </div>
      <p className="doc-endpoint-summary">{endpoint.summary}</p>

      {endpoint.parameters && endpoint.parameters.length > 0 && (
        <ParameterTable
          table={{
            columns: ['Parameter', 'In', 'Type', 'Required', 'Description'],
            rows: endpoint.parameters.map((p) => [
              p.name,
              p.location,
              p.type,
              p.required ? 'Yes' : 'No',
              p.description
            ])
          }}
        />
      )}

      {endpoint.requestExample && (
        <CodeBlock
          snippet={{ label: 'Request Example', language: 'json', code: endpoint.requestExample }}
          copyKey={`${copyKey}-req`}
          copiedKey={copiedKey}
          onCopy={onCopy}
        />
      )}

      {endpoint.responseExample && (
        <CodeBlock
          snippet={{ label: 'Response Example', language: 'json', code: endpoint.responseExample }}
          copyKey={`${copyKey}-res`}
          copiedKey={copiedKey}
          onCopy={onCopy}
        />
      )}

      {endpoint.statusCodes && endpoint.statusCodes.length > 0 && (
        <div className="doc-status-row">
          {endpoint.statusCodes.map((sc) => (
            <span key={sc.code} className="doc-status-pill">
              <strong>{sc.code}</strong> {sc.meaning}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export const ArticleMetadata: React.FC<{ article: GuideArticle }> = ({ article }) => (
  <div className="doc-meta-strip">
    <span className="doc-meta-item">Version {article.version}</span>
    <span className="doc-meta-dot" aria-hidden="true">·</span>
    <span className="doc-meta-item">Reviewed {article.lastReviewed}</span>
    <span className="doc-meta-dot" aria-hidden="true">·</span>
    <span className="doc-meta-item">{article.readingMinutes} min read</span>
    <div className="doc-audience-row">
      {article.audience.map((aud) => (
        <span key={aud} className="doc-audience-tag">
          {aud}
        </span>
      ))}
    </div>
  </div>
);

export const RelatedArticles: React.FC<{
  articles: GuideArticle[];
  onSelect: (slug: string) => void;
}> = ({ articles, onSelect }) => {
  if (articles.length === 0) return null;
  return (
    <div className="doc-related-wrap">
      <div className="ug-toc-title" style={{ marginBottom: 10 }}>Related Documentation</div>
      <div className="doc-related-grid">
        {articles.map((rel) => (
          <button
            key={rel.slug}
            type="button"
            className="doc-related-card"
            onClick={() => onSelect(rel.slug)}
          >
            <span className="doc-related-cat">{rel.order} · {rel.category}</span>
            <strong>{rel.title}</strong>
            <span>{rel.summary}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
