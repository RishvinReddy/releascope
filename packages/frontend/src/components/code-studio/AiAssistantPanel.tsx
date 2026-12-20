import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Cpu,
  Shield,
  Zap,
  TestTube,
  Copy,
  Check,
  HelpCircle
} from 'lucide-react';
import type { CodeStudioOpenTab } from '../../types/codeStudio';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  contextPath?: string;
  model?: string;
}

interface AiAssistantPanelProps {
  activeTab: CodeStudioOpenTab | null;
  activeModel?: string;
  onExplainCode: (instruction?: string) => Promise<void>;
  onAnalyzeCode: (scope: string) => Promise<void>;
  onGeneratePatch: (prompt: string, operation: string) => Promise<void>;
  loadingAi: boolean;
  messages: ChatMessage[];
  onSendMessage: (text: string) => Promise<void>;
}

export const AiAssistantPanel: React.FC<AiAssistantPanelProps> = ({
  activeTab,
  activeModel = 'qwen3.5:9b',
  onExplainCode,
  onAnalyzeCode,
  onGeneratePatch,
  loadingAi,
  messages,
  onSendMessage
}) => {
  const [inputText, setInputText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loadingAi]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || loadingAi) return;
    const text = inputText;
    setInputText('');
    await onSendMessage(text);
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <aside className="cs-assistant-panel">
      {/* 1. Header & Model Status */}
      <div className="cs-assistant-header">
        <div className="cs-assistant-brand">
          <div className="cs-assistant-avatar">
            <Sparkles size={14} />
          </div>
          <div>
            <div className="cs-assistant-title">AI Assistant ({activeModel})</div>
            <div className="cs-assistant-sub">Local Ollama Inference</div>
          </div>
        </div>

        <div className="cs-assistant-status-tag">
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#16A34A', display: 'inline-block' }} />
          <span>Ready</span>
        </div>
      </div>

      {/* 2. Grounded Context Indicator */}
      <div className="cs-assistant-context-bar">
        <span style={{ color: '#64748B', fontWeight: 600 }}>Context:</span>
        {activeTab ? (
          <span className="cs-context-path" title={activeTab.path}>
            {activeTab.path}
          </span>
        ) : (
          <span style={{ color: '#94A3B8', fontStyle: 'italic' }}>No active file</span>
        )}
      </div>

      {/* 3. Quick Action Chips */}
      <div className="cs-quick-actions-bar">
        <button
          type="button"
          disabled={!activeTab || loadingAi}
          onClick={() => onExplainCode()}
          className="cs-quick-action-btn"
          title={`Explain active file with ${activeModel}`}
        >
          <HelpCircle size={13} color="#315EFB" />
          <span>Explain</span>
        </button>

        <button
          type="button"
          disabled={!activeTab || loadingAi}
          onClick={() => onAnalyzeCode('SECURITY')}
          className="cs-quick-action-btn"
          title="Analyze active file for security vulnerabilities"
        >
          <Shield size={13} color="#DC2626" />
          <span>Find Bugs</span>
        </button>

        <button
          type="button"
          disabled={!activeTab || loadingAi}
          onClick={() => onGeneratePatch('Refactor and clean up code maintainability', 'REFACTOR')}
          className="cs-quick-action-btn"
          title="Propose refactoring patch"
        >
          <Zap size={13} color="#7C3AED" />
          <span>Refactor</span>
        </button>

        <button
          type="button"
          disabled={!activeTab || loadingAi}
          onClick={() => onGeneratePatch('Generate comprehensive unit tests', 'TEST_GEN')}
          className="cs-quick-action-btn"
          title="Generate automated tests"
        >
          <TestTube size={13} color="#16A34A" />
          <span>Generate Tests</span>
        </button>
      </div>

      {/* 4. Chat Message Stream */}
      <div className="cs-chat-scroll-container">
        {messages.length === 0 ? (
          <div style={{ margin: 'auto 0', textAlign: 'center', padding: '16px', color: '#64748B' }}>
            <Sparkles size={24} color="#315EFB" style={{ margin: '0 auto 8px auto', display: 'block', opacity: 0.8 }} />
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A', marginBottom: '4px' }}>
              Grounded Code Intelligence
            </div>
            <p style={{ fontSize: '11px', lineHeight: 1.5, color: '#64748B', margin: 0 }}>
              Ask questions about the active file, request automated bug hunting, or propose surgical code patches.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`cs-chat-bubble ${msg.role === 'user' ? 'user' : 'assistant'}`}
            >
              <div className="cs-chat-bubble-header">
                <span>{msg.role === 'user' ? 'You' : msg.model || activeModel}</span>
                <span>{msg.timestamp}</span>
              </div>
              <div className="cs-chat-content-text">{msg.content}</div>
              {msg.role === 'assistant' && (
                <div style={{ marginTop: '8px', paddingTop: '6px', borderTop: '1px solid #EDF2FA', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10px', color: '#94A3B8' }}>
                  <span>Deterministic validation ready</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(msg.content, msg.id)}
                    style={{ background: 'transparent', border: 'none', color: '#64748B', display: 'flex', alignItems: 'center', gap: '3px', cursor: 'pointer', padding: '2px 4px' }}
                  >
                    {copiedId === msg.id ? <Check size={11} color="#16A34A" /> : <Copy size={11} />}
                    <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}

        {loadingAi && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '8px', background: '#F8FAFD', border: '1px solid #D5DEEC', fontSize: '11px', color: '#315EFB' }}>
            <Cpu size={14} className="animate-spin" color="#315EFB" />
            <span style={{ fontWeight: 600 }}>{activeModel} is thinking...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 5. Message Input Area */}
      <form onSubmit={handleSend} className="cs-assistant-input-form">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={activeTab ? `Ask about ${activeTab.name}...` : 'Open a file to ask questions...'}
          disabled={!activeTab || loadingAi}
          className="cs-chat-input"
        />
        <button
          type="submit"
          disabled={!inputText.trim() || loadingAi || !activeTab}
          className="cs-chat-send-btn"
          title="Send message"
        >
          <Send size={13} />
        </button>
      </form>
    </aside>
  );
};
