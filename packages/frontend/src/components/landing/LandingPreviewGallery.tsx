import React, { useState } from 'react';
import { 
  Sparkles, 
  Activity, 
  LayoutDashboard, 
  Database, 
  ExternalLink, 
  CheckCircle2, 
  AlertTriangle, 
  GitCommit,
  GitBranch
} from 'lucide-react';
import { useRouter } from '../../router/Router';

interface GalleryTab {
  id: string;
  label: string;
  icon: React.ReactNode;
  route: string;
  title: string;
  description: string;
}

const TABS: GalleryTab[] = [
  {
    id: 'ai',
    label: 'AI Intelligence & Policy Gate',
    icon: <Sparkles size={16} />,
    route: '/app/ai-intelligence',
    title: 'Controlled CRC32 Defect Grounding & Policy Gate',
    description:
      'Inspect local Qwen inference, directional diff analysis, and hard deterministic policy gate overrides on failing CI runs.'
  },
  {
    id: 'monitoring',
    label: 'Live CI/CD Monitoring',
    icon: <Activity size={16} />,
    route: '/app/monitoring',
    title: 'Real-Time Pipeline Telemetry & Branch Tracking',
    description:
      'Continuous stream of commits, GitHub Actions workflow states, execution durations, and step-level failures.'
  },
  {
    id: 'overview',
    label: 'Deployment Readiness Overview',
    icon: <LayoutDashboard size={16} />,
    route: '/app/overview',
    title: 'Health Scoring & Deployment Velocity Metrics',
    description:
      'Aggregate operational readiness, failure trends, active policy blocks, and deterministic rule coverage.'
  },
  {
    id: 'explorer',
    label: 'Audit Explorer & History',
    icon: <Database size={16} />,
    route: '/app/explorer',
    title: 'Historical Audit Trail & Telemetry Explorer',
    description:
      'Filterable archive of all historical builds, diagnoses, deterministic pattern matches, and human sign-offs.'
  },
  {
    id: 'branches',
    label: 'Multi-Branch Controls',
    icon: <GitBranch size={16} />,
    route: '/app/monitoring',
    title: 'Multi-Branch Discovery, Drawer & AI Policy Controls',
    description:
      'Manage up to 500 branches per repository, configure AI analysis policies (DEFAULT_BRANCH_ONLY, ALL_NEW, MANUAL_ONLY), toggle monitoring, and inspect soft-deleted branches.'
  }
];

export const LandingPreviewGallery: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('ai');
  const { navigate } = useRouter();

  const currentTab = TABS.find((t) => t.id === activeTab) || TABS[0];

  return (
    <section className="lp-section" id="gallery" aria-label="Application Preview Gallery">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-section-pretitle">Console Tour</div>
          <h2 className="lp-section-title">Experience DeployPulse in Action</h2>
          <p className="lp-section-desc">
            Explore interactive previews of the DeployPulse console views. Every view is connected to live SQLite state and local intelligence.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="lp-gallery-tabs" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`lp-gallery-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {tab.icon}
                {tab.label}
              </span>
            </button>
          ))}
        </div>

        {/* Tab Viewport Card */}
        <div className="lp-glass-card" style={{ padding: 28, overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', margin: '0 0 6px 0' }}>
                {currentTab.title}
              </h3>
              <p style={{ fontSize: 13, color: 'var(--lp-text-secondary)', margin: 0, maxWidth: 700 }}>
                {currentTab.description}
              </p>
            </div>
            <button
              type="button"
              className="lp-btn-primary"
              style={{ fontSize: 13, padding: '8px 16px' }}
              onClick={() => navigate(currentTab.route)}
              aria-label={`Open ${currentTab.label} in App`}
            >
              <span>Open in App</span>
              <ExternalLink size={14} />
            </button>
          </div>

          {/* Interactive Screen Mockup depending on active tab */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: 20,
              minHeight: 320,
              display: 'flex',
              flexDirection: 'column',
              gap: 16
            }}
          >
            {activeTab === 'ai' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <GitCommit size={16} style={{ color: '#2563eb' }} />
                    <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0f172a', fontSize: 13 }}>commit 9a224ed</span>
                    <span style={{ fontSize: 11, background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', padding: '2px 8px', borderRadius: 4, fontWeight: 700 }}>
                      POLICY GATE: CHANGES_REQUESTED
                    </span>
                  </div>
                  <span style={{ fontSize: 11, color: '#64748b' }}>Model: qwen2.5-coder:3b (local)</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
                  <div style={{ background: '#ffffff', padding: 14, borderRadius: 8, border: '1px solid #fecaca' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#dc2626', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <AlertTriangle size={13} />
                      CI GROUND TRUTH FAILURE
                    </div>
                    <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.5 }}>
                      Expected checksum: <code style={{ color: '#15803d' }}>0x4B3B3B3B</code><br />
                      Received checksum: <code style={{ color: '#dc2626' }}>0x12345678</code><br />
                      File: <code>src/checksum.ts:21</code>
                    </div>
                  </div>

                  <div style={{ background: '#ffffff', padding: 14, borderRadius: 8, border: '1px solid #bbf7d0' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#15803d', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <CheckCircle2 size={13} />
                      DIRECTIONAL DIFF REMEDIATION
                    </div>
                    <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.5 }}>
                      Diagnosis: Replaced bitwise XOR (^) with arithmetic addition (+).<br />
                      Recommended Patch: Restore XOR operator.<br />
                      Validation: <span style={{ color: '#15803d', fontWeight: 600 }}>6/6 checks passed</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'monitoring' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748b', fontSize: 12, paddingBottom: 6, borderBottom: '1px solid #e2e8f0' }}>
                  <span>RECENT COMMITS & WORKFLOW RUNS</span>
                  <span style={{ color: '#15803d' }}>● Telemetry WebSocket Active</span>
                </div>
                {[
                  { sha: '9a224ed', branch: 'deploypulse/manual-ai-test', msg: 'Introduce controlled CRC32 defect', status: 'FAILED', time: '14m ago' },
                  { sha: '1b58f14', branch: 'main', msg: 'feat(policy): deterministic safety gate enforcement', status: 'PASSED', time: '1h ago' },
                  { sha: 'a718c30', branch: 'main', msg: 'fix(engine): add rule 47 for stack frame parsing', status: 'PASSED', time: '3h ago' }
                ].map((row, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', border: '1px solid #e2e8f0', padding: '10px 14px', borderRadius: 6, fontSize: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontFamily: 'monospace', color: '#2563eb', fontWeight: 600 }}>{row.sha}</span>
                      <span style={{ color: '#0f172a' }}>{row.msg}</span>
                      <span style={{ fontSize: 10, background: '#f1f5f9', color: '#475569', padding: '2px 6px', borderRadius: 4 }}>{row.branch}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ 
                        fontSize: 10, 
                        fontWeight: 700, 
                        padding: '2px 8px', 
                        borderRadius: 4, 
                        background: row.status === 'PASSED' ? '#f0fdf4' : '#fef2f2',
                        color: row.status === 'PASSED' ? '#15803d' : '#b91c1c',
                        border: row.status === 'PASSED' ? '1px solid #bbf7d0' : '1px solid #fecaca'
                      }}>
                        {row.status}
                      </span>
                      <span style={{ color: '#64748b', fontSize: 11 }}>{row.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'overview' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
                <div style={{ background: '#ffffff', padding: 18, borderRadius: 8, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)' }}>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>OVERALL HEALTH SCORE</div>
                  <div style={{ fontSize: 32, fontWeight: 800, color: '#2563eb', marginTop: 4 }}>98.4%</div>
                  <div style={{ fontSize: 11, color: '#15803d', marginTop: 4 }}>+1.2% this week</div>
                </div>
                <div style={{ background: '#ffffff', padding: 18, borderRadius: 8, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)' }}>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>DETERMINISTIC RULES</div>
                  <div style={{ fontSize: 32, fontWeight: 800, color: '#15803d', marginTop: 4 }}>47 / 47</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Active & Verified</div>
                </div>
                <div style={{ background: '#ffffff', padding: 18, borderRadius: 8, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)' }}>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>POLICY OVERRIDES</div>
                  <div style={{ fontSize: 32, fontWeight: 800, color: '#b45309', marginTop: 4 }}>1 Active</div>
                  <div style={{ fontSize: 11, color: '#dc2626', marginTop: 4 }}>PR #1 Blocked (CI failure)</div>
                </div>
                <div style={{ background: '#ffffff', padding: 18, borderRadius: 8, border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)' }}>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>LOCAL MODEL EXECUTION</div>
                  <div style={{ fontSize: 32, fontWeight: 800, color: '#7c3aed', marginTop: 4 }}>Ollama</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>Hardware-dependent local inference</div>
                </div>
              </div>
            )}

            {activeTab === 'explorer' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input
                    type="text"
                    readOnly
                    value="Filter: repo:YashwanthNavari/testingfile status:FAILED rule:TEST_FAILURE"
                    style={{ flex: 1, background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 6, padding: '8px 12px', fontSize: 12, color: '#0f172a', fontFamily: 'monospace' }}
                  />
                  <span style={{ fontSize: 11, color: '#2563eb' }}>1 result matched</span>
                </div>
                <div style={{ background: '#ffffff', padding: 14, borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#0f172a', fontWeight: 600, marginBottom: 6 }}>
                    <span>Record #42 • Analysis Scope: SHA 9a224ed</span>
                    <span style={{ color: '#b91c1c' }}>Blocked by Policy</span>
                  </div>
                  <div style={{ color: 'var(--lp-text-secondary)', lineHeight: 1.5 }}>
                    Ingested run: #129381 • Job: <code>unit-tests</code> • Deterministic rule: <code>TEST_FAILURE</code> (HIGH) • Specificity: 95/100 • Remediation validated across 6 checks.
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'branches' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <GitBranch size={15} style={{ color: '#2563eb' }} />
                    <span style={{ fontWeight: 600, color: '#0f172a', fontSize: 13 }}>YashwanthNavari/testingfile</span>
                    <span style={{ fontSize: 11, background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '2px 8px', borderRadius: 4 }}>
                      4 branches discovered (500 cap)
                    </span>
                    <span style={{ fontSize: 11, background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '2px 8px', borderRadius: 4 }}>
                      1 deleted (preserved)
                    </span>
                  </div>
                  <span style={{ fontSize: 11, color: '#64748b' }}>ETag Cache: Active (304 Not Modified)</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    { name: 'main', isDefault: true, monitored: true, policy: 'DEFAULT_BRANCH_ONLY', headSha: '1b58f14', isDeleted: false, badge: 'DEFAULT' },
                    { name: 'deploypulse/manual-ai-test', isDefault: false, monitored: true, policy: 'DEFAULT_BRANCH_ONLY', headSha: '9a224ed', isDeleted: false, badge: 'MONITORED' },
                    { name: 'feature/directional-diff', isDefault: false, monitored: true, policy: 'ALL_NEW', headSha: '3c10a9f', isDeleted: false, badge: 'AI ACTIVE' },
                    { name: 'legacy/v0.9', isDefault: false, monitored: false, policy: 'MANUAL_ONLY', headSha: '8d42c1e', isDeleted: true, badge: 'DELETED (INACTIVE)' }
                  ].map((br, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', border: '1px solid #e2e8f0', padding: '10px 14px', borderRadius: 6, fontSize: 12, opacity: br.isDeleted ? 0.65 : 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <GitBranch size={13} style={{ color: br.isDeleted ? '#94a3b8' : br.isDefault ? '#2563eb' : '#7c3aed' }} />
                        <span style={{ fontFamily: 'monospace', fontWeight: 600, color: br.isDeleted ? '#94a3b8' : '#0f172a' }}>{br.name}</span>
                        {br.isDefault && <span style={{ fontSize: 10, background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>DEFAULT</span>}
                        <span style={{ fontSize: 10, color: 'var(--lp-text-muted)' }}>Head: <code>{br.headSha}</code></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ fontSize: 10, background: '#f1f5f9', border: '1px solid #e2e8f0', color: '#475569', padding: '2px 8px', borderRadius: 4, fontFamily: 'monospace' }}>
                          Policy: {br.policy}
                        </span>
                        <span style={{ 
                          fontSize: 10, 
                          fontWeight: 700, 
                          padding: '2px 8px', 
                          borderRadius: 4,
                          background: br.isDeleted ? '#f1f5f9' : br.monitored ? '#f0fdf4' : '#fef2f2',
                          color: br.isDeleted ? '#64748b' : br.monitored ? '#15803d' : '#b91c1c',
                          border: br.isDeleted ? '1px solid #cbd5e1' : br.monitored ? '1px solid #bbf7d0' : '1px solid #fecaca'
                        }}>
                          {br.badge}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
