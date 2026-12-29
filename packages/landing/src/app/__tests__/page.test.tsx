import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Home from '../page';

describe('Home', () => {
  it('renders the hero, features, control, workflow and install sections', () => {
    render(<Home />);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Accounting operations, from voucher to boardroom/,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'A full finance operating system' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'Control is architectural, not bolted on',
      })
    ).toBeInTheDocument();
    expect(screen.getByText('Capture')).toBeInTheDocument();
    expect(screen.getByText('Run it locally')).toBeInTheDocument();
    expect(screen.getByText('8+')).toBeInTheDocument();
  });

  it('renders researched accounting modules and report families', () => {
    render(<Home />);
    expect(screen.getAllByText('Cash and banking').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Inventory and costing').length).toBeGreaterThan(
      0
    );
    expect(screen.getByText('Balance sheet')).toBeInTheDocument();
    expect(
      screen.getByText('Tax authority declaration handoff')
    ).toBeInTheDocument();
  });
});
