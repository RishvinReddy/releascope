import React, { useState } from 'react';
import { Sparkles, Copy, Check, RefreshCw, AlertTriangle } from 'lucide-react';
import type { AiOrchestrationEnvelope } from '../../config/api';

export interface AiAdvisoryCardProps<T> {
  title: string;
  envelope: AiOrchestrationEnvelope<T> | null;
  loading: boolean;
  onRegenerate?: () => void;
  copyText?: string;
  children?: (data: T) => React.ReactNode;
}

export function AiAdvisoryCard<T>({
  title,
  envelope,
  loading,
  onRegenerate,
  copyText,
  children
}: AiAdvisoryCardProps<T>) {
  const [copied, setCopied] = useState(false);

  if (!loading && !envelope) return null;

  const handleCopy = async () => {
    const text = copyText || (envelope?.data ? JSON.stringify(envelope.data, null, 2) : '');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      style={{
        background: '#F8F7F3',
        border: '1px solid #D8DFEC',
        borderLeft: '4px solid #2563EB',
        borderRadius: 10,
        padding: '16px 18px',
        marginTop: 14,
        fontFamily: '"Times New Roman", Times, serif'
      }}
      role="region"
      aria-label={`${title} AI Advisory`}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '3px 9px',
              borderRadius: 999,
              background: '#EFF6FF',
              color: '#1D4ED8',
              border: '1px solid #BFDBFE',
              fontFamily: '"Courier New", Courier, monospace',
              fontSize: 11,
              fontWeight: 700
            }}
          >
            <Sparkles size={11} aria-hidden="true" />
            AI-GENERATED ADVISORY
          </span>
          <strong style={{ fontFamily: 'Georgia, serif', fontSize: 16.5, color: '#172033' }}>
            {title}
          </strong>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {envelope?.data && (
            <button type="button" className="ai-btn" style={{ padding: '5px 10px', fontSize: 11.5 }} onClick={() => void handleCopy()}>
              {copied ? <Check size={12} /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
          {onRegenerate && (
            <button type="button" className="ai-btn" style={{ padding: '5px 10px', fontSize: 11.5 }} onClick={onRegenerate} disabled={loading}>
              <RefreshCw size={12} className={loading ? 'spin-icon' : ''} />
              <span>{loading ? 'Generating...' : 'Regenerate'}</span>
            </button>
          )}
        </div>
      </div>

      {envelope && (
        <div style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: 11, color: '#526077', marginBottom: 10 }}>
          Model: {envelope.model || 'unconfigured'} · Generated: {new Date(envelope.generatedAt).toLocaleTimeString()} · Latency: {envelope.latencyMs}ms · Status: {envelope.status}
          {envelope.ungroundedReferencesRemoved ? ` · Filtered ${envelope.ungroundedReferencesRemoved} ungrounded ref(s)` : ''}
        </div>
      )}

      {loading ? (
        <div style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: 12.5, color: '#526077', padding: '10px 0' }}>
          Running local AI advisory against retrieved evidence...
        </div>
      ) : envelope && envelope.status !== 'COMPLETED' ? (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            padding: '10px 12px',
            borderRadius: 8,
            background: '#FFFBEB',
            border: '1px solid #FDE68A',
            color: '#92400E',
            fontSize: 14
          }}
        >
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Local AI advisory unavailable ({envelope.status}):</strong>{' '}
            {envelope.error || 'Deterministic diagnostics and policy gates remain active.'}
          </div>
        </div>
      ) : envelope?.data && children ? (
        children(envelope.data)
      ) : null}
    </div>
  );
}
