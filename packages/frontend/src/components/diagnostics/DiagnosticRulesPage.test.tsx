import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DiagnosticRulesPage } from './DiagnosticRulesPage';
import * as api from '../../config/api';

describe('DiagnosticRulesPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders 10 failure domains, loads live rule registry, filters rules, and toggles remediation guidance', async () => {
    vi.spyOn(api, 'fetchDiagnosticRulesRegistry').mockResolvedValue({
      totalRules: 2,
      activeRules: 2,
      mutable: false,
      byCategory: { TEST_FAILURE: 1, BUILD_ERROR: 1 },
      rules: [
        {
          id: 'TEST_ASSERTION_ERROR',
          category: 'TEST_FAILURE',
          name: 'Test Assertion Failure',
          description: 'Detects assertion mismatch.',
          specificity: 95,
          matchStrength: 'HIGH',
          patternsCount: 4,
          active: true,
          recommendations: ['Inspect the failing assertion line.']
        },
        {
          id: 'TS_COMPILE_ERROR',
          category: 'BUILD_ERROR',
          name: 'TypeScript Compilation Error',
          description: 'Detects tsc compile errors.',
          specificity: 90,
          matchStrength: 'CRITICAL',
          patternsCount: 2,
          active: true,
          recommendations: ['Run npm run typecheck locally.']
        }
      ]
    });

    render(<DiagnosticRulesPage />);

    // Expand one of the 10 failure domain cards
    const depCard = screen.getByRole('button', { name: /1\. Dependency Errors/i });
    fireEvent.click(depCard);
    expect(screen.getByText(/DEP-001: Missing npm lockfile/i)).toBeInTheDocument();

    // Wait for live registry rules
    expect(await screen.findByText('Test Assertion Failure')).toBeInTheDocument();
    expect(screen.getByText('TypeScript Compilation Error')).toBeInTheDocument();

    // Filter by search
    fireEvent.change(screen.getByLabelText(/Search diagnostic rules/i), { target: { value: 'Assertion' } });
    expect(screen.getByText('Test Assertion Failure')).toBeInTheDocument();
    expect(screen.queryByText('TypeScript Compilation Error')).not.toBeInTheDocument();

    // Expand remediation guidance
    fireEvent.click(screen.getByRole('button', { name: /View Remediation Guidance/i }));
    await waitFor(() => {
      expect(screen.getByText('Inspect the failing assertion line.')).toBeInTheDocument();
    });
  });
});
