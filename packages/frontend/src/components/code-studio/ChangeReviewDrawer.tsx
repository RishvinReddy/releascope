import React, { useState } from 'react';
import { DiffEditor } from '@monaco-editor/react';
import {
  AlertCircle,
  FileDiff,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Play,
  Check,
  X,
  ChevronUp,
  ChevronDown,
  Layers,
  Sparkles
} from 'lucide-react';
import type {
  CodeStudioFinding,
  CodeStudioFileChange,
  CodeStudioPatch,
  CodeStudioValidationReport
} from '../../types/codeStudio';

type DrawerTab = 'findings' | 'changes' | 'diff' | 'validation' | 'patches';

interface ChangeReviewDrawerProps {
  findings: CodeStudioFinding[];
  changes: CodeStudioFileChange[];
  patches: CodeStudioPatch[];
  validationReport: {
    allPassed: boolean;
    validatedFilesCount: number;
    reports: CodeStudioValidationReport[];
  } | null;
  selectedDiffFile: {
    path: string;
    original: string;
    modified: string;
  } | null;
  onSelectDiffFile: (path: string) => void;
  onRevertFile: (path: string) => Promise<void>;
  onAcceptPatch: (patchId: string) => Promise<void>;
  onRejectPatch: (patchId: string) => Promise<void>;
  onRunValidation: () => Promise<void>;
  validating: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
}

export const ChangeReviewDrawer: React.FC<ChangeReviewDrawerProps> = ({
  findings,
  changes,
  patches,
  validationReport,
  selectedDiffFile,
  onSelectDiffFile,
  onRevertFile,
  onAcceptPatch,
  onRejectPatch,
  onRunValidation,
  validating,
  isOpen,
  onToggleOpen
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('findings');

  return (
    <div
      className="cs-bottom-drawer"
      style={{ height: isOpen ? '240px' : '38px' }}
    >
      {/* 1. Drawer Header / Tab Bar */}
      <div className="cs-drawer-tab-bar">
        <div className="cs-drawer-tabs-left">
          {/* Findings Tab */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('findings');
              if (!isOpen) onToggleOpen();
            }}
            className={`cs-drawer-tab-btn ${isOpen && activeTab === 'findings' ? 'active' : ''}`}
          >
            <AlertCircle size={13} color="#2563EB" />
            <span>AI Findings</span>
            {findings.length > 0 && (
              <span className="cs-tab-count-badge">
                {findings.length}
              </span>
            )}
          </button>

          {/* Changes Tab */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('changes');
              if (!isOpen) onToggleOpen();
            }}
            className={`cs-drawer-tab-btn ${isOpen && activeTab === 'changes' ? 'active' : ''}`}
          >
            <FileDiff size={13} color="#0284C7" />
            <span>Local Changes</span>
            {changes.length > 0 && (
              <span className="cs-tab-count-badge" style={{ background: '#E0F2FE', color: '#0284C7' }}>
                {changes.length}
              </span>
            )}
          </button>

          {/* Diff Review Tab */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('diff');
              if (!isOpen) onToggleOpen();
            }}
            className={`cs-drawer-tab-btn ${isOpen && activeTab === 'diff' ? 'active' : ''}`}
          >
            <Layers size={13} color="#7C3AED" />
            <span>Diff Review</span>
          </button>

          {/* Patches Tab */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('patches');
              if (!isOpen) onToggleOpen();
            }}
            className={`cs-drawer-tab-btn ${isOpen && activeTab === 'patches' ? 'active' : ''}`}
          >
            <Sparkles size={13} color="#D97706" />
            <span>Patches</span>
            {patches.length > 0 && (
              <span className="cs-tab-count-badge" style={{ background: '#FEF3C7', color: '#D97706' }}>
                {patches.length}
              </span>
            )}
          </button>

          {/* Validation Lab Tab */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('validation');
              if (!isOpen) onToggleOpen();
            }}
            className={`cs-drawer-tab-btn ${isOpen && activeTab === 'validation' ? 'active' : ''}`}
          >
            <CheckCircle2 size={13} color="#16A34A" />
            <span>Validation Lab</span>
            {validationReport && (
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  padding: '1px 5px',
                  borderRadius: '4px',
                  background: validationReport.allPassed ? '#DCFCE7' : '#FEE2E2',
                  color: validationReport.allPassed ? '#16A34A' : '#DC2626'
                }}
              >
                {validationReport.allPassed ? 'PASS' : 'FAIL'}
              </span>
            )}
          </button>
        </div>

        {/* Right Drawer Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={onRunValidation}
            disabled={validating}
            className="cs-btn-action"
            style={{ fontSize: '11px', padding: '3px 8px' }}
            title="Execute syntax and AST checks on modified files"
          >
            <Play size={11} color="#16A34A" />
            <span>{validating ? 'Checking...' : 'Run Static Checks'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleOpen}
            className="cs-icon-btn"
            title={isOpen ? 'Collapse Bottom Panel' : 'Expand Bottom Panel'}
            aria-label="Toggle Bottom Panel"
          >
            {isOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>
      </div>

      {/* 2. Drawer Content Area */}
      {isOpen && (
        <div className="cs-drawer-body">
          {/* TAB 1: Findings */}
          {activeTab === 'findings' && (
            <div>
              {findings.length === 0 ? (
                <div style={{ padding: '24px 0', textAlign: 'center', color: '#94A3B8', fontSize: '12px' }}>
                  No findings detected yet. Click &quot;Find Bugs&quot; in the AI Assistant to scan the active file.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {findings.map((f) => (
                    <div
                      key={f.id}
                      style={{ padding: '10px 12px', borderRadius: '8px', background: '#F8FAFD', border: '1px solid #D5DEEC', display: 'flex', flexDirection: 'column', gap: '6px' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span
                            className={`cs-badge-severity ${
                              f.severity === 'CRITICAL' || f.severity === 'HIGH'
                                ? 'high'
                                : f.severity === 'MEDIUM'
                                ? 'medium'
                                : 'low'
                            }`}
                          >
                            {f.severity}
                          </span>
                          <span style={{ fontWeight: 600, color: '#0F172A', fontSize: '12px' }}>{f.title}</span>
                          <span style={{ fontFamily: 'monospace', color: '#64748B', fontSize: '11px' }}>
                            {f.filePath}
                            {f.lineStart ? `:${f.lineStart}` : ''}
                          </span>
                        </div>
                        <span style={{ fontSize: '10px', color: '#94A3B8', fontFamily: 'monospace' }}>{f.category}</span>
                      </div>
                      <p style={{ margin: 0, color: '#475569', fontSize: '12px', lineHeight: 1.5 }}>{f.explanation}</p>
                      {f.evidence && (
                        <pre style={{ margin: 0, padding: '6px 8px', borderRadius: '4px', background: '#FFFFFF', border: '1px solid #E2E8F0', fontFamily: 'monospace', fontSize: '11px', color: '#334155', overflowX: 'auto' }}>
                          {f.evidence}
                        </pre>
                      )}
                      <div style={{ fontSize: '11px', color: '#2563EB', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ fontWeight: 700 }}>Recommendation:</span>
                        <span>{f.suggestedAction}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Changes */}
          {activeTab === 'changes' && (
            <div>
              {changes.length === 0 ? (
                <div style={{ padding: '24px 0', textAlign: 'center', color: '#94A3B8', fontSize: '12px' }}>
                  No local changes in working copy. All files match repository baseline.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {changes.map((c) => (
                    <div
                      key={c.id}
                      style={{ padding: '8px 12px', borderRadius: '6px', background: '#F8FAFD', border: '1px solid #D5DEEC', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 6px', borderRadius: '4px', background: '#E0F2FE', color: '#0284C7' }}>
                          {c.change_type}
                        </span>
                        <span style={{ fontFamily: 'monospace', color: '#0F172A', fontSize: '12px', fontWeight: 600 }}>{c.file_path}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDiffFile(c.file_path);
                            setActiveTab('diff');
                          }}
                          className="cs-btn-action"
                          style={{ fontSize: '11px', padding: '3px 8px' }}
                        >
                          View Diff
                        </button>
                        <button
                          type="button"
                          onClick={() => onRevertFile(c.file_path)}
                          className="cs-btn-action"
                          style={{ fontSize: '11px', padding: '3px 8px', color: '#DC2626', borderColor: '#FECACA', background: '#FEF2F2' }}
                        >
                          <RotateCcw size={11} />
                          <span>Revert</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Diff Review */}
          {activeTab === 'diff' && (
            <div style={{ height: '180px', display: 'flex', flexDirection: 'column' }}>
              {selectedDiffFile ? (
                <div style={{ flex: 1, height: '100%' }}>
                  <DiffEditor
                    height="100%"
                    original={selectedDiffFile.original}
                    modified={selectedDiffFile.modified}
                    language="typescript"
                    theme="vs"
                    options={{
                      readOnly: true,
                      minimap: { enabled: false },
                      fontSize: 12,
                      fontFamily: "'IBM Plex Mono', Consolas, monospace",
                      renderSideBySide: true,
                      automaticLayout: true
                    }}
                  />
                </div>
              ) : (
                <div style={{ padding: '24px 0', textAlign: 'center', color: '#94A3B8', fontSize: '12px' }}>
                  Select a modified file from the &quot;Local Changes&quot; tab or generate an AI patch to review side-by-side diffs.
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Patches */}
          {activeTab === 'patches' && (
            <div>
              {patches.length === 0 ? (
                <div style={{ padding: '24px 0', textAlign: 'center', color: '#94A3B8', fontSize: '12px' }}>
                  No AI-generated patch proposals recorded for this workspace.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {patches.map((p) => (
                    <div key={p.id} className="cs-patch-card">
                      <div className="cs-patch-card-header">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 6px', borderRadius: '4px', background: '#F3E8FF', color: '#7E22CE' }}>
                            {p.operation}
                          </span>
                          <span style={{ fontWeight: 600, color: '#0F172A', fontSize: '12px' }}>{p.summary}</span>
                          <span style={{ fontFamily: 'monospace', color: '#64748B', fontSize: '11px' }}>{p.target_file}</span>
                        </div>
                        <div>
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '4px',
                              background:
                                p.review_status === 'ACCEPTED'
                                  ? '#DCFCE7'
                                  : p.review_status === 'REJECTED'
                                  ? '#FEE2E2'
                                  : '#FEF3C7',
                              color:
                                p.review_status === 'ACCEPTED'
                                  ? '#15803D'
                                  : p.review_status === 'REJECTED'
                                  ? '#B91C1C'
                                  : '#B45309'
                            }}
                          >
                            {p.review_status}
                          </span>
                        </div>
                      </div>

                      <p style={{ margin: '4px 0 8px 0', color: '#475569', fontSize: '12px' }}>{p.explanation}</p>

                      {p.review_status === 'PENDING' && (
                        <div className="cs-patch-card-actions">
                          <button
                            type="button"
                            onClick={() => onAcceptPatch(p.id)}
                            className="cs-btn-accept"
                          >
                            <Check size={12} />
                            <span>Accept Patch</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectPatch(p.id)}
                            className="cs-btn-reject"
                          >
                            <X size={12} />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: Validation */}
          {activeTab === 'validation' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ padding: '8px 12px', borderRadius: '6px', background: '#F8FAFD', border: '1px solid #D5DEEC', fontSize: '11px', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>
                  <strong style={{ color: '#0F172A' }}>Syntax & Static Validation Lab:</strong> In-memory TypeScript AST parsing, syntax validation, and patch integrity checks.
                </span>
                <span style={{ fontSize: '10px', color: '#94A3B8' }}>
                  Runtime test execution not available in browser/host environment
                </span>
              </div>

              {!validationReport ? (
                <div style={{ padding: '24px 0', textAlign: 'center', color: '#94A3B8', fontSize: '12px' }}>
                  Static validation not yet executed. Click &quot;Run Static Checks&quot; to test TypeScript AST and syntax on all modified files.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: 700,
                        background: validationReport.allPassed ? '#DCFCE7' : '#FEE2E2',
                        color: validationReport.allPassed ? '#15803D' : '#B91C1C'
                      }}
                    >
                      {validationReport.allPassed ? 'ALL CHECKS PASSED' : 'VALIDATION FAILED'}
                    </span>
                    <span style={{ color: '#64748B', fontSize: '11px' }}>
                      Validated {validationReport.validatedFilesCount} modified file(s)
                    </span>
                  </div>

                  {validationReport.reports.map((r) => (
                    <div
                      key={r.filePath}
                      style={{ padding: '8px 12px', borderRadius: '6px', background: '#F8FAFD', border: '1px solid #D5DEEC', display: 'flex', flexDirection: 'column', gap: '4px' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 600, color: '#0F172A' }}>
                          {r.filePath}
                        </span>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            color: r.overallStatus === 'PASS' ? '#16A34A' : '#DC2626'
                          }}
                        >
                          {r.overallStatus}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                        {r.checks.map((chk, i) => (
                          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px' }}>
                            {chk.status === 'PASS' ? (
                              <CheckCircle2 size={12} color="#16A34A" style={{ flexShrink: 0 }} />
                            ) : (
                              <XCircle size={12} color="#DC2626" style={{ flexShrink: 0 }} />
                            )}
                            <span style={{ fontWeight: 600, color: '#334155' }}>{chk.checkName}:</span>
                            <span style={{ color: '#64748B' }}>{chk.message}</span>
                            {chk.line && (
                              <span style={{ color: '#DC2626', fontFamily: 'monospace', fontSize: '10px' }}>
                                (Line {chk.line}:{chk.column})
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
