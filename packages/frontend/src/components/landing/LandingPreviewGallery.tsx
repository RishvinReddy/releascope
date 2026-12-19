import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldAlert, Terminal, GitBranch, Code2, ChevronLeft, ChevronRight } from 'lucide-react';

const GALLERY_VIEWS = [
  {
    id: 'winter-demo',
    tab: 'Winter Relief Demo (Simulated)',
    icon: <ShieldAlert size={14} aria-hidden="true" />,
    badge: 'Simulated Seasonal Scenario',
    title: 'Sub-Zero Threshold Regression Detection & Policy Block',
    caption:
      'Simulated Winter Hacks 2026 scenario (build-bros/winter-relief-dispatch): changing temperature <= 0 to temperature < 0 misses alerts at 0°C. Deterministic diagnostics identify TEST_FAILURE and return BLOCKED.',
    code: [
      'FAIL  src/services/shelter-priority.test.ts:42:21',
      'AssertionError: expected "NORMAL" to be "CRITICAL_WINTER_ALERT" (input: 0C)',
      'Rule: TEST_ASSERTION_ERROR · Category: TEST_FAILURE · Release Gate: BLOCKED'
    ]
  },
  {
    id: 'crc32',
    tab: 'CRC32 Regression (Historical)',
    icon: <Terminal size={14} aria-hidden="true" />,
    badge: 'Illustrative Controlled Regression',
    title: 'Historical CRC32 Defect Grounding & Directional Diff',
    caption:
      'Separate historical controlled regression where bitwise XOR (^) was replaced by addition (+). Directional diff grounding isolates (-) baseline vs (+) introduced lines for local Qwen2.5-Coder.',
    code: [
      '@@ -21,1 +21,1 @@ src/checksum.ts',
      '- crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xFF];',
      '+ crc = (crc >>> 8) + crcTable[(crc ^ byte) & 0xFF];'
    ]
  },
  {
    id: 'monitoring',
    tab: 'Multi-Branch Monitoring',
    icon: <GitBranch size={14} aria-hidden="true" />,
    badge: 'Implemented Engine',
    title: 'Branch Discovery, ETag Caching & Deletion Guard',
    caption:
      'Discovers branches across paginated GitHub endpoints with per-branch AI policies (DEFAULT_BRANCH_ONLY, ALL_NEW, MANUAL_ONLY) and soft-delete preservation.',
    code: [
      'GET /api/monitoring/repositories/:id/branches',
      'ETag: 304 Not Modified · Deletion Guard: Active on truncated pagination',
      'SQLite WAL: branch_observations history preserved across branch lifecycles'
    ]
  },
  {
    id: 'studio',
    tab: 'Code Studio',
    icon: <Code2 size={14} aria-hidden="true" />,
    badge: 'Path-Validated Workspace',
    title: 'In-Browser File Inspection, AST Validation & Patch Review',
    caption:
      'Inspects repository files with path-traversal protection, TypeScript AST / JSON / YAML validation, and explicit human accept/reject patch workflows (not OS-sandboxed).',
    code: [
      'POST /api/code-studio/workspaces/:id/validate',
      'Checks: TypeScript In-Memory AST Parse · JSON Schema · YAML Indentation',
      'Policy: Human review required before patch acceptance'
    ]
  }
];

export const LandingPreviewGallery: React.FC = () => {
  const [activeId, setActiveId] = useState<string>('winter-demo');
  const currentIdx = Math.max(0, GALLERY_VIEWS.findIndex((v) => v.id === activeId));
  const current = GALLERY_VIEWS[currentIdx];

  const goPrev = () => {
    const nextIdx = (currentIdx - 1 + GALLERY_VIEWS.length) % GALLERY_VIEWS.length;
    setActiveId(GALLERY_VIEWS[nextIdx].id);
  };

  const goNext = () => {
    const nextIdx = (currentIdx + 1) % GALLERY_VIEWS.length;
    setActiveId(GALLERY_VIEWS[nextIdx].id);
  };

  return (
    <section id="gallery" className="lp-section lp-section-ivory" aria-label="Application Preview Gallery">
      <div className="lp-container">
        <div className="lp-section-header">
          <div className="lp-eyebrow">08 // WORKSPACE SHOWCASE</div>
          <h2 className="lp-section-title">Inspect Evidence Across Every Stage</h2>
          <p className="lp-section-subtitle">
            Switch between the simulated Winter Relief scenario, historical CRC32 validation, multi-branch monitoring, and Code Studio.
          </p>
        </div>

        <div className="lp-tabs-bar" role="tablist" aria-label="Preview gallery views">
          {GALLERY_VIEWS.map((view) => (
            <button
              key={view.id}
              type="button"
              role="tab"
              aria-selected={view.id === activeId}
              className={`lp-tab-btn${view.id === activeId ? ' active' : ''}`}
              onClick={() => setActiveId(view.id)}
            >
              {view.icon}
              <span>{view.tab}</span>
            </button>
          ))}
        </div>

        <div className="lp-card" role="tabpanel" aria-label={current.title} style={{ maxWidth: 920, margin: '0 auto' }}>
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <span className="lp-badge lp-badge-blue">{current.badge}</span>
              <span className="lp-mono" style={{ fontSize: 12, color: 'var(--lp-text-muted)' }}>
                VIEW {String(currentIdx + 1).padStart(2, '0')} / {String(GALLERY_VIEWS.length).padStart(2, '0')}
              </span>
            </div>
            <h3 className="lp-card-title" style={{ fontSize: 22, marginBottom: 10 }}>
              {current.title}
            </h3>
            <p className="lp-card-text" style={{ marginBottom: 18 }}>
              {current.caption}
            </p>
            <div className="lp-ws-code-inset">
              {current.code.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
          </motion.div>

          <div className="lp-pipeline-controls">
            <button type="button" className="lp-btn-secondary" onClick={goPrev} aria-label="Previous preview">
              <ChevronLeft size={14} aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button type="button" className="lp-btn-secondary" onClick={goNext} aria-label="Next preview">
              <span>Next</span>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
