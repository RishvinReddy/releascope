import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { InvestigationConsole } from './InvestigationConsole';

describe('Interactive InvestigationConsole', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to Winter Relief controlled simulation with build-bros/winter-relief-dispatch', () => {
    render(<InvestigationConsole />);

    expect(screen.getByText('build-bros/winter-relief-dispatch')).toBeInTheDocument();
    expect(screen.getByText('CONTROLLED SIMULATION')).toBeInTheDocument();
    expect(screen.getByText('BLOCKED · DEMO RESPONSE')).toBeInTheDocument();
  });

  it('switches between Winter Relief and CRC32 Checksum scenarios', () => {
    render(<InvestigationConsole />);

    fireEvent.click(screen.getByRole('tab', { name: 'CRC32 Checksum' }));

    expect(screen.getByText('illustrative-example/checksum-module')).toBeInTheDocument();
    expect(screen.getByText('ILLUSTRATIVE CONTROLLED SCENARIO')).toBeInTheDocument();
    expect(screen.getByText('ILLUSTRATIVE · REVIEW REQUIRED')).toBeInTheDocument();
  });

  it('selects queue items and updates central diagnostic inspector & AI narrative', () => {
    render(<InvestigationConsole />);

    fireEvent.click(screen.getByRole('option', { name: /Typecheck/i }));
    expect(screen.getByText(/0 compiler errors across workspace/i)).toBeInTheDocument();
    expect(screen.getByText(/Typechecking passed because both <= and < are type-compatible/i)).toBeInTheDocument();
  });

  it('toggles Directional Diff and Sanitized CI Log, expands evidence/rule/decision, and copies content', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<InvestigationConsole />);

    // Expand rule details & diagnostic evidence
    fireEvent.click(screen.getByRole('button', { name: /RULE: TEST_ASSERTION_ERROR/i }));
    expect(screen.getByText(/Detects unit\/integration test assertion mismatches/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Inspect diagnostic evidence/i }));
    expect(screen.getByRole('region', { name: /Supporting diagnostic evidence/i })).toBeInTheDocument();

    // Switch to Sanitized CI Log & copy
    fireEvent.click(screen.getByRole('tab', { name: 'Sanitized CI Log' }));
    expect(screen.getByText(/ILLUSTRATIVE SANITIZED OUTPUT/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Copy sanitized CI log/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Copied')).toBeInTheDocument();
    });

    // Expand release decision & AI evidence refs
    fireEvent.click(screen.getByRole('button', { name: /Why this decision\?/i }));
    expect(screen.getByText(/controlled Winter Relief demonstration returns a blocked decision/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show evidence refs/i }));
    expect(screen.getByText(/Deleted operator: <= 0/i)).toBeInTheDocument();
  });

  it('switches Engineering Principles interactively', () => {
    render(<InvestigationConsole />);

    fireEvent.click(screen.getByRole('button', { name: /01 — AI ASSISTS/i }));
    expect(screen.getByText(/locally hosted Ollama daemon/i)).toBeInTheDocument();
  });
});
