import React, { useState } from 'react';
import {
  runReleaseReadinessAdvisor,
  runChangeRiskAssessment,
  generateAiReleaseNotes,
  askRepositoryIntelligence,
  type AiOrchestrationEnvelope,
  type ReleaseReadinessData,
  type ChangeRiskData,
  type ReleaseNotesData,
  type RepositoryQaData
} from '../../config/api';
import { AiAdvisoryCard } from './AiAdvisoryCard';

type WorkbenchTab = 'readiness' | 'change-risk' | 'release-notes' | 'repo-qa';

export const AiLifecycleWorkbench: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('readiness');
  const [loading, setLoading] = useState(false);

  // Release Readiness
  const [readinessEnv, setReadinessEnv] = useState<AiOrchestrationEnvelope<ReleaseReadinessData> | null>(null);

  // Change Risk
  const [riskOwner, setRiskOwner] = useState('');
  const [riskRepo, setRiskRepo] = useState('');
  const [riskSha, setRiskSha] = useState('');
  const [riskEnv, setRiskEnv] = useState<AiOrchestrationEnvelope<ChangeRiskData> | null>(null);

  // Release Notes
  const [notesAudience, setNotesAudience] = useState<'technical' | 'user-facing'>('technical');
  const [notesEnv, setNotesEnv] = useState<AiOrchestrationEnvelope<ReleaseNotesData> | null>(null);
  const [editableMarkdown, setEditableMarkdown] = useState('');

  // Repository Q&A
  const [qaQuestion, setQaQuestion] = useState('');
  const [qaEnv, setQaEnv] = useState<AiOrchestrationEnvelope<RepositoryQaData> | null>(null);

  const handleRunReadiness = async () => {
    setLoading(true);
    try {
      const res = await runReleaseReadinessAdvisor({});
      setReadinessEnv(res);
    } finally {
      setLoading(false);
    }
  };

  const handleRunRisk = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const res = await runChangeRiskAssessment({
        owner: riskOwner.trim() || undefined,
        repo: riskRepo.trim() || undefined,
        commitSha: riskSha.trim() || undefined
      });
      setRiskEnv(res);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateNotes = async () => {
    setLoading(true);
    try {
      const res = await generateAiReleaseNotes({ audience: notesAudience });
      setNotesEnv(res);
      if (res.data?.markdown) {
        setEditableMarkdown(res.data.markdown);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAskQuestion = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!qaQuestion.trim()) return;
    setLoading(true);
    try {
      const res = await askRepositoryIntelligence({ question: qaQuestion.trim() });
      setQaEnv(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="ai-header-card" aria-labelledby="ai-lifecycle-heading">
      <div className="ai-eyebrow">SDLC ADVISORY LAYER · LOCAL OLLAMA</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
        <div>
          <h2 id="ai-lifecycle-heading" style={{ fontFamily: 'Georgia, serif', fontSize: 22, margin: '0 0 4px', color: '#172033' }}>
            Delivery Lifecycle Intelligence
          </h2>
          <p className="ai-page-subtitle" style={{ fontSize: 15 }}>
            Evidence-grounded local AI advisories across release readiness, change risk, release notes, and repository telemetry.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="tablist" aria-label="Lifecycle AI Capabilities">
          {(
            [
              { id: 'readiness', label: 'Release Readiness' },
              { id: 'change-risk', label: 'Change Risk' },
              { id: 'release-notes', label: 'Release Notes' },
              { id: 'repo-qa', label: 'Repository Q&A' }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`ai-btn${activeTab === tab.id ? ' ai-btn-primary' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'readiness' && (
        <div>
          <button type="button" className="ai-btn ai-btn-primary" onClick={() => void handleRunReadiness()} disabled={loading}>
            {loading ? 'Evaluating Readiness...' : 'Explain Release Readiness'}
          </button>
          <AiAdvisoryCard title="Release Readiness Advisor" envelope={readinessEnv} loading={loading} onRegenerate={() => void handleRunReadiness()}>
            {(data) => (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14.5 }}>
                <div><strong>Release Summary:</strong> {data.releaseSummary}</div>
                {data.verifiedEvidence.length > 0 && <div><strong>Verified Evidence:</strong> {data.verifiedEvidence.join(' · ')}</div>}
                {data.blockingConditions.length > 0 && <div><strong>Blocking Conditions:</strong> {data.blockingConditions.join(' · ')}</div>}
                {data.missingValidation.length > 0 && <div><strong>Missing Validation:</strong> {data.missingValidation.join(' · ')}</div>}
                {data.recommendedNextSteps.length > 0 && <div><strong>Next Steps:</strong> {data.recommendedNextSteps.join(' · ')}</div>}
              </div>
            )}
          </AiAdvisoryCard>
        </div>
      )}

      {activeTab === 'change-risk' && (
        <form onSubmit={(e) => void handleRunRisk(e)}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <input type="text" className="ai-control-input" placeholder="Owner (optional)" aria-label="Change risk owner" value={riskOwner} onChange={(e) => setRiskOwner(e.target.value)} />
            <input type="text" className="ai-control-input" placeholder="Repo (optional)" aria-label="Change risk repo" value={riskRepo} onChange={(e) => setRiskRepo(e.target.value)} />
            <input type="text" className="ai-control-input" placeholder="Commit SHA" aria-label="Change risk commit SHA" value={riskSha} onChange={(e) => setRiskSha(e.target.value)} />
            <button type="submit" className="ai-btn ai-btn-primary" disabled={loading}>
              {loading ? 'Assessing Risk...' : 'Assess Change Risk'}
            </button>
          </div>
          <AiAdvisoryCard title="Change Risk Assessment" envelope={riskEnv} loading={loading} onRegenerate={() => void handleRunRisk()}>
            {(data) => (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14.5 }}>
                <div><strong>Risk Level:</strong> <code>{data.riskLevel}</code></div>
                <div><strong>Rationale:</strong> {data.riskRationale}</div>
                {data.recommendedTests.length > 0 && <div><strong>Recommended Tests:</strong> {data.recommendedTests.join(' · ')}</div>}
                {data.reviewChecklist.length > 0 && <div><strong>Review Checklist:</strong> {data.reviewChecklist.join(' · ')}</div>}
              </div>
            )}
          </AiAdvisoryCard>
        </form>
      )}

      {activeTab === 'release-notes' && (
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <select
              className="ai-control-input"
              aria-label="Release notes audience"
              value={notesAudience}
              onChange={(e) => setNotesAudience(e.target.value as 'technical' | 'user-facing')}
            >
              <option value="technical">Technical Release Notes</option>
              <option value="user-facing">User-Facing Release Notes</option>
            </select>
            <button type="button" className="ai-btn ai-btn-primary" onClick={() => void handleGenerateNotes()} disabled={loading}>
              {loading ? 'Drafting Notes...' : 'Generate Draft Release Notes'}
            </button>
          </div>
          <AiAdvisoryCard
            title="Release Notes Draft (Editable)"
            envelope={notesEnv}
            loading={loading}
            copyText={editableMarkdown}
            onRegenerate={() => void handleGenerateNotes()}
          >
            {(data) => (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 15 }}><strong>{data.title}</strong></div>
                <textarea
                  aria-label="Editable release notes markdown"
                  value={editableMarkdown}
                  onChange={(e) => setEditableMarkdown(e.target.value)}
                  rows={8}
                  style={{
                    width: '100%',
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid #E7E8EC',
                    fontFamily: '"Courier New", Courier, monospace',
                    fontSize: 12.5,
                    background: '#FFFFFF',
                    color: '#172033'
                  }}
                />
                {data.sourceReferences.length > 0 && (
                  <div style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: 11.5, color: '#526077' }}>
                    Sources: {data.sourceReferences.join(', ')}
                  </div>
                )}
              </div>
            )}
          </AiAdvisoryCard>
        </div>
      )}

      {activeTab === 'repo-qa' && (
        <form onSubmit={(e) => void handleAskQuestion(e)}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <input
              type="text"
              className="ai-control-input"
              style={{ flex: 1, minWidth: 240 }}
              aria-label="Ask about connected repositories"
              placeholder="e.g. Why did the latest workflow fail?"
              value={qaQuestion}
              onChange={(e) => setQaQuestion(e.target.value)}
            />
            <button type="submit" className="ai-btn ai-btn-primary" disabled={loading || !qaQuestion.trim()}>
              {loading ? 'Querying Evidence...' : 'Ask Repository Intelligence'}
            </button>
          </div>
          <AiAdvisoryCard title="Repository Intelligence Answer" envelope={qaEnv} loading={loading} onRegenerate={() => void handleAskQuestion()}>
            {(data) => (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14.5 }}>
                <div>{data.answer}</div>
                {data.evidenceReferences.length > 0 && (
                  <div style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: 12, color: '#526077' }}>
                    Evidence: {data.evidenceReferences.join(' · ')}
                  </div>
                )}
                <div style={{ fontSize: 13, color: '#526077' }}><strong>Uncertainty:</strong> {data.uncertainty}</div>
              </div>
            )}
          </AiAdvisoryCard>
        </form>
      )}
    </section>
  );
};
