import React from 'react';
import { FileCode2 } from 'lucide-react';
import type { DemoDiagnostic } from './investigation-demo.data';

export interface InvestigationQueueProps {
  diagnostics: DemoDiagnostic[];
  selectedId: string;
  onSelectDiagnostic: (id: string) => void;
}

export const InvestigationQueue: React.FC<InvestigationQueueProps> = ({
  diagnostics,
  selectedId,
  onSelectDiagnostic
}) => {
  const activeDiagnostic = diagnostics.find((d) => d.id === selectedId) || diagnostics[0];

  return (
    <aside className="ic-queue-pane" aria-label="Investigation queue">
      <div>
        <h3 className="ic-pane-label">INVESTIGATION QUEUE</h3>
        <div className="ic-queue-list" role="listbox" aria-label="Diagnostic records">
          {diagnostics.map((item) => {
            const isSelected = item.id === activeDiagnostic.id;
            const statusColor =
              item.status === 'failed'
                ? 'var(--lp-danger)'
                : item.status === 'passed'
                ? 'var(--lp-success)'
                : 'var(--lp-warning)';
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`ic-queue-btn${isSelected ? ' active' : ''}`}
                onClick={() => onSelectDiagnostic(item.id)}
              >
                <div className="lp-mono" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--lp-text-primary)' }}>
                  {item.title}
                </div>
                <div className="lp-mono" style={{ fontSize: 11, color: statusColor, marginTop: 2 }}>
                  {item.category} · {item.status.toUpperCase()}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {activeDiagnostic?.filePath && (
        <div>
          <h3 className="ic-pane-label">AFFECTED FILE</h3>
          <div className="ic-queue-btn active" style={{ cursor: 'default' }}>
            <div className="lp-mono" style={{ fontSize: 11.5, color: 'var(--lp-text-primary)', wordBreak: 'break-word' }}>
              <FileCode2 size={12} style={{ display: 'inline', marginRight: 5 }} aria-hidden="true" />
              {activeDiagnostic.filePath}
              {activeDiagnostic.lineNumber ? `:${activeDiagnostic.lineNumber}` : ''}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
