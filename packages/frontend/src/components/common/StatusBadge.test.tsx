import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusBadge } from './StatusBadge';

describe('StatusBadge Component', () => {
  it('renders success badge with checkmark icon', () => {
    render(<StatusBadge status="completed" conclusion="success" />);
    const badge = screen.getByRole('status');
    expect(badge).toHaveClass('badge-success');
    expect(badge).toHaveTextContent('Success');
  });

  it('renders failure badge with error icon', () => {
    render(<StatusBadge status="completed" conclusion="failure" />);
    const badge = screen.getByRole('status');
    expect(badge).toHaveClass('badge-failure');
    expect(badge).toHaveTextContent('Failed');
  });

  it('renders cancelled badge with neutral styling', () => {
    render(<StatusBadge status="completed" conclusion="cancelled" />);
    const badge = screen.getByRole('status');
    expect(badge).toHaveClass('badge-neutral');
    expect(badge).toHaveTextContent('Cancelled');
  });

  it('renders timed_out badge with warning styling', () => {
    render(<StatusBadge status="completed" conclusion="timed_out" />);
    const badge = screen.getByRole('status');
    expect(badge).toHaveClass('badge-warning');
    expect(badge).toHaveTextContent('Timed Out');
  });

  it('renders in_progress badge with running styling', () => {
    render(<StatusBadge status="in_progress" conclusion={null} />);
    const badge = screen.getByRole('status');
    expect(badge).toHaveClass('badge-running');
    expect(badge).toHaveTextContent('In Progress');
  });
});
