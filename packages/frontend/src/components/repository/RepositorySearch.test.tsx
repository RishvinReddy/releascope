import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RepositorySearch } from './RepositorySearch';

describe('RepositorySearch Component', () => {
  it('renders input field and verified shortcuts', () => {
    const onSearch = vi.fn();
    render(<RepositorySearch onSearch={onSearch} loading={false} />);

    expect(screen.getByPlaceholderText(/actions\/toolkit/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /actions\/toolkit/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /expressjs\/express/i })).toBeInTheDocument();
  });

  it('validates empty submission', () => {
    const onSearch = vi.fn();
    render(<RepositorySearch onSearch={onSearch} loading={false} />);

    const submitBtn = screen.getByRole('button', { name: /Explore Runs/i });
    expect(submitBtn).toBeDisabled();
  });

  it('displays error for malformed input without slash', () => {
    const onSearch = vi.fn();
    render(<RepositorySearch onSearch={onSearch} loading={false} />);

    const input = screen.getByPlaceholderText(/actions\/toolkit/i);
    fireEvent.change(input, { target: { value: 'justarepo' } });

    const submitBtn = screen.getByRole('button', { name: /Explore Runs/i });
    fireEvent.click(submitBtn);

    expect(screen.getByRole('alert')).toHaveTextContent(/Invalid format/i);
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('displays error for invalid characters', () => {
    const onSearch = vi.fn();
    render(<RepositorySearch onSearch={onSearch} loading={false} />);

    const input = screen.getByPlaceholderText(/actions\/toolkit/i);
    fireEvent.change(input, { target: { value: 'bad owner/bad repo' } });

    const submitBtn = screen.getByRole('button', { name: /Explore Runs/i });
    fireEvent.click(submitBtn);

    expect(screen.getByRole('alert')).toHaveTextContent(/invalid characters/i);
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('calls onSearch when submitting valid owner/repo', () => {
    const onSearch = vi.fn();
    render(<RepositorySearch onSearch={onSearch} loading={false} />);

    const input = screen.getByPlaceholderText(/actions\/toolkit/i);
    fireEvent.change(input, { target: { value: 'actions/toolkit' } });

    const submitBtn = screen.getByRole('button', { name: /Explore Runs/i });
    fireEvent.click(submitBtn);

    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith('actions', 'toolkit');
  });

  it('calls onSearch when clicking a shortcut chip', () => {
    const onSearch = vi.fn();
    render(<RepositorySearch onSearch={onSearch} loading={false} />);

    const shortcut = screen.getByRole('button', { name: /expressjs\/express/i });
    fireEvent.click(shortcut);

    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith('expressjs', 'express');
  });
});
