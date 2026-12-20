import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Play, Square, RefreshCw, XCircle } from 'lucide-react';
import './ai-intelligence.css';
import {
  fetchAiStatus,
  checkOllamaRuntime,
  startOllamaModel,
  stopOllamaRuntime,
  type OllamaCheckResponse
} from '../../config/api';

const OLLAMA_SYNC_EVENT = 'releascope-ollama-status-changed';

export interface OllamaRuntimeControlProps {
  compact?: boolean;
}

export const OllamaRuntimeControl: React.FC<OllamaRuntimeControlProps> = ({ compact = false }) => {
  const [runtimeOnline, setRuntimeOnline] = useState(false);
  const [activeModel, setActiveModel] = useState<string>('qwen3.5:9b');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [checkInfo, setCheckInfo] = useState<OllamaCheckResponse | null>(null);
  const [selectedModel, setSelectedModel] = useState('qwen3.5:9b');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const status = await fetchAiStatus();
      if (status) {
        setRuntimeOnline(Boolean(status.runtimeAvailable));
        if (status.modelName) {
          setActiveModel(status.modelName);
          setSelectedModel((prev) => prev || status.modelName);
        }
      }
    } catch {
      // Non-fatal in header
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
    const onSync = () => {
      void refreshStatus();
    };
    const interval = window.setInterval(() => {
      void refreshStatus();
    }, 15000);
    window.addEventListener(OLLAMA_SYNC_EVENT, onSync);
    window.addEventListener('focus', onSync);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener(OLLAMA_SYNC_EVENT, onSync);
      window.removeEventListener('focus', onSync);
    };
  }, [refreshStatus]);

  const handleOpenControl = async () => {
    setChecking(true);
    setFeedback(null);
    setIsModalOpen(true);
    try {
      const check = await checkOllamaRuntime();
      setCheckInfo(check);
      if (check.availableModels.length > 0) {
        setSelectedModel(check.activeModel || check.availableModels[0]);
      } else if (check.activeModel) {
        setSelectedModel(check.activeModel);
      }
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to check local Ollama runtime.'
      });
    } finally {
      setChecking(false);
    }
  };

  const handleRunSelectedModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const model = selectedModel.trim();
    if (!model) return;
    setStarting(true);
    setFeedback(null);
    try {
      const res = await startOllamaModel(model);
      setFeedback({ ok: true, text: res.message });
      await refreshStatus();
      window.dispatchEvent(new Event(OLLAMA_SYNC_EVENT));
      setTimeout(() => {
        setIsModalOpen(false);
        setFeedback(null);
      }, 900);
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to start selected model.'
      });
    } finally {
      setStarting(false);
    }
  };

  const handleStop = async () => {
    setStopping(true);
    setFeedback(null);
    try {
      const res = await stopOllamaRuntime();
      setRuntimeOnline(Boolean(res.running));
      await refreshStatus();
      window.dispatchEvent(new Event(OLLAMA_SYNC_EVENT));
    } catch {
      // Non-fatal
    } finally {
      setStopping(false);
    }
  };

  const modalNode =
    isModalOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="ai-modal-overlay"
            style={{ zIndex: 9999 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="header-ollama-modal-heading"
            onClick={() => !starting && setIsModalOpen(false)}
          >
            <div className="ai-modal-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="ai-modal-top">
                <div>
                  <div className="ai-eyebrow" style={{ marginBottom: 4 }}>LOCAL LLM RUNTIME</div>
                  <h2 id="header-ollama-modal-heading" className="ai-modal-title">
                    Start Ollama &amp; Select Model
                  </h2>
                </div>
                <button
                  type="button"
                  className="btn-icon-subtle"
                  aria-label="Close Ollama modal"
                  onClick={() => !starting && setIsModalOpen(false)}
                >
                  <XCircle size={18} />
                </button>
              </div>

              {checking ? (
                <div
                  style={{
                    padding: '20px 0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    fontFamily: '"Courier New", Courier, monospace',
                    fontSize: 13
                  }}
                >
                  <RefreshCw size={15} className="spin-icon" aria-hidden="true" />
                  <span>Checking local Ollama binary, daemon, and installed models...</span>
                </div>
              ) : (
                <form onSubmit={(e) => void handleRunSelectedModel(e)}>
                  {checkInfo && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: '#F3F5F8',
                        border: '1px solid #E7E8EC',
                        fontFamily: '"Courier New", Courier, monospace',
                        fontSize: 12,
                        color: '#172033',
                        marginBottom: 14
                      }}
                    >
                      {checkInfo.message}
                    </div>
                  )}

                  {checkInfo && checkInfo.availableModels.length > 0 && (
                    <div className="ai-field">
                      <label htmlFor="header-ollama-model-select">Installed Local Models</label>
                      <select
                        id="header-ollama-model-select"
                        className="ai-control-input"
                        style={{ width: '100%', padding: '9px 12px' }}
                        value={selectedModel}
                        onChange={(e) => setSelectedModel(e.target.value)}
                      >
                        {checkInfo.availableModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="ai-field">
                    <label htmlFor="header-ollama-model-input">Model Name to Run</label>
                    <input
                      id="header-ollama-model-input"
                      type="text"
                      placeholder="e.g. qwen3.5:9b"
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      required
                    />
                  </div>

                  {feedback && (
                    <div
                      role="status"
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        fontFamily: '"Courier New", Courier, monospace',
                        fontSize: 12,
                        background: feedback.ok ? '#ECFDF5' : '#FEF2F2',
                        color: feedback.ok ? '#0F766E' : '#B91C1C',
                        border: `1px solid ${feedback.ok ? '#A7F3D0' : '#FECACA'}`,
                        marginBottom: 12
                      }}
                    >
                      {feedback.text}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
                    <button
                      type="button"
                      className="ai-btn"
                      onClick={() => setIsModalOpen(false)}
                      disabled={starting}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="ai-btn ai-btn-primary"
                      disabled={starting || !selectedModel.trim()}
                    >
                      <Play size={13} aria-hidden="true" />
                      <span>{starting ? 'Starting Model...' : 'Run Selected Model'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {runtimeOnline ? (
        <button
          type="button"
          className="header-glass-pill"
          style={{
            borderColor: '#FECACA',
            color: '#B91C1C',
            background: '#FEF2F2',
            fontFamily: '"Courier New", Courier, monospace',
            fontSize: compact ? 11.5 : 12,
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6
          }}
          onClick={() => void handleStop()}
          disabled={stopping}
          title={`Local Ollama running (${activeModel}). Click to stop Ollama runtime.`}
        >
          <Square size={12} aria-hidden="true" />
          <span>{stopping ? 'Stopping...' : 'Stop Ollama'}</span>
        </button>
      ) : (
        <button
          type="button"
          className="header-glass-pill"
          style={{
            borderColor: '#A7F3D0',
            color: '#0F766E',
            background: '#ECFDF5',
            fontFamily: '"Courier New", Courier, monospace',
            fontSize: compact ? 11.5 : 12,
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6
          }}
          onClick={() => void handleOpenControl()}
          disabled={checking}
          title="Check local Ollama, select a model, and start local inference"
        >
          <Play size={12} aria-hidden="true" />
          <span>{checking ? 'Checking...' : 'Run Ollama'}</span>
        </button>
      )}
      {modalNode}
    </>
  );
};
