import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HistoryView } from './HistoryView';
import * as api from '../../config/api';

describe('HistoryView', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders accurate SQLite WAL copy, Export JSON action, and Winter Relief demo in empty state', async () => {
    vi.spyOn(api, 'fetchAnalyses').mockResolvedValue({
      analyses: [],
      totalCount: 0,
      page: 1,
      perPage: 15,
      totalPages: 1
    });

    render(<HistoryView />);

    await waitFor(() => {
      expect(screen.getByText(/No Failure Diagnoses Found/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Persistent SQLite WAL audit trail/i)).toBeInTheDocument();
    expect(screen.queryByText(/Immutable audit trail/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Export JSON/i })).toHaveAttribute('download', 'releascope-analyses-export.json');
    expect(screen.getByRole('button', { name: /Load Winter Relief Demo/i })).toBeInTheDocument();
  });

  it('renders archived records, filters by search query, and opens detail modal on Inspect', async () => {
    const sampleAnalysis: any = {
      id: 'an_1',
      workflowName: 'Winter Relief CI',
      jobName: 'test-dispatch-engine',
      runId: 101,
      branch: 'main',
      failureCategory: 'TEST_FAILURE',
      severity: 'HIGH',
      matchStrength: '95/100',
      summary: 'Boundary condition temperature <= 0 regressed to < 0.',
      evidence: [{ lineNumber: 42, ruleId: 'TEST_ASSERTION_ERROR', content: 'Expected CRITICAL_ALERT at 0°C' }],
      recommendations: ['Restore <= 0 boundary check.'],
      createdAt: '2026-12-20T00:00:00.000Z'
    };

    vi.spyOn(api, 'fetchAnalyses').mockResolvedValue({
      analyses: [sampleAnalysis],
      totalCount: 1,
      page: 1,
      perPage: 15,
      totalPages: 1
    });
    vi.spyOn(api, 'fetchAnalysisById').mockResolvedValue({ analysis: sampleAnalysis } as any);

    render(<HistoryView />);

    expect(await screen.findByText('Winter Relief CI')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Search/i), { target: { value: 'nonexistent-xyz' } });
    expect(screen.getByText(/No Failure Diagnoses Found/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reset Filters/i }));
    expect(await screen.findByText('Winter Relief CI')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Inspect/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Extracted Runner Log Evidence/i)).toBeInTheDocument();
  });
});
