import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { LoanJourneyVisualizer } from '../src/components/LoanJourneyVisualizer';
import {
  validStandardJourney,
  validSentBackJourney,
  validRejectedJourney,
  validMinimalJourney,
} from '../src/fixtures';

describe('LoanJourneyVisualizer Component', () => {
  it('renders the visualizer with toolbar, legend, and stages', () => {
    render(<LoanJourneyVisualizer data={validStandardJourney} />);

    // Check legend items
    expect(screen.getByRole('region', { name: /process status legend/i })).toBeDefined();
    expect(screen.getByText('Completed')).toBeDefined();
    expect(screen.getByText('In Progress')).toBeDefined();

    // Check controls
    expect(screen.getByRole('button', { name: /zoom in/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /zoom out/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /fit journey to view/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /play journey replay/i })).toBeDefined();

    // Check stages rendered
    expect(screen.getByText('Lead Creation')).toBeDefined();
    expect(screen.getByText('Credit Underwriting')).toBeDefined();
  });

  it('triggers onStageSelect and opens details modal when a stage is clicked', () => {
    const handleStageSelect = vi.fn();
    const handleSelectionChange = vi.fn();

    render(
      <LoanJourneyVisualizer
        data={validStandardJourney}
        onStageSelect={handleStageSelect}
        onSelectionChange={handleSelectionChange}
      />
    );

    // Click on Credit Underwriting stage card
    const stageCard = screen.getByText('Credit Underwriting');
    fireEvent.click(stageCard);

    expect(handleStageSelect).toHaveBeenCalledTimes(1);
    expect(handleStageSelect.mock.calls[0][0].id).toBe('credit_underwriting');
    expect(handleSelectionChange).toHaveBeenCalledTimes(1);

    // Modal should be open with details
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeDefined();
    expect(within(dialog).getByRole('heading', { name: 'Credit Underwriting' })).toBeDefined();

    // Close button works
    const closeBtn = screen.getByRole('button', { name: /close details dialog/i });
    fireEvent.click(closeBtn);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes modal on Escape key', () => {
    render(<LoanJourneyVisualizer data={validStandardJourney} />);

    // Open modal by clicking Lead Creation
    fireEvent.click(screen.getByText('Lead Creation'));
    expect(screen.getByRole('dialog')).toBeDefined();

    // Press Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('supports progressive disclosure: expands and collapses sub-activities', () => {
    render(<LoanJourneyVisualizer data={validStandardJourney} />);

    // Check expand/collapse all
    const collapseAllBtn = screen.getByRole('button', { name: /collapse all stages/i });
    fireEvent.click(collapseAllBtn);

    const expandAllBtn = screen.getByRole('button', { name: /expand all stages/i });
    fireEvent.click(expandAllBtn);

    // Underwriting breakdown should show sub-activities
    expect(screen.getByText('Internal Credit Score Check')).toBeDefined();
    expect(screen.getByText('Credit Bureau Report')).toBeDefined();
    expect(screen.getByText('FOIR Analysis')).toBeDefined();
    expect(screen.getByText('Financial Check')).toBeDefined();
  });

  it('triggers onActivitySelect when a sub-activity is clicked', () => {
    const handleActivitySelect = vi.fn();

    render(
      <LoanJourneyVisualizer
        data={validStandardJourney}
        onActivitySelect={handleActivitySelect}
      />
    );

    // Sub-activity is visible by default (credit_underwriting is expanded)
    const actNode = screen.getByText('Internal Credit Score Check');
    fireEvent.click(actNode);

    expect(handleActivitySelect).toHaveBeenCalledTimes(1);
    expect(handleActivitySelect.mock.calls[0][1].id).toBe('uw_credit_score');

    // Dialog should show sub-activity details
    expect(screen.getByRole('dialog')).toBeDefined();
    expect(screen.getByText(/sub-activity details/i)).toBeDefined();
  });

  it('toggles replay journey animation', () => {
    vi.useFakeTimers();

    render(<LoanJourneyVisualizer data={validStandardJourney} replaySpeed={200} />);

    const replayBtn = screen.getByRole('button', { name: /play journey replay/i });
    expect(replayBtn).toBeDefined();

    // Start replay
    fireEvent.click(replayBtn);
    expect(screen.getByText(/replaying/i)).toBeDefined();

    // Advance timers
    act(() => {
      vi.advanceTimersByTime(500);
    });

    // Pause replay
    const pauseBtn = screen.getByRole('button', { name: /pause journey replay/i });
    fireEvent.click(pauseBtn);

    vi.useRealTimers();
  });

  it('handles zoom controls without crashing', () => {
    render(<LoanJourneyVisualizer data={validStandardJourney} />);

    const zoomInBtn = screen.getByRole('button', { name: /zoom in/i });
    const zoomOutBtn = screen.getByRole('button', { name: /zoom out/i });
    const fitBtn = screen.getByRole('button', { name: /fit journey to view/i });

    fireEvent.click(zoomInBtn);
    expect(screen.getByText('115%')).toBeDefined();

    fireEvent.click(zoomOutBtn);
    expect(screen.getByText('100%')).toBeDefined();

    fireEvent.click(fitBtn);
  });

  it('renders responsive compact variant cleanly', () => {
    render(<LoanJourneyVisualizer data={validStandardJourney} variant="compact" />);

    const feed = screen.getByRole('feed', { name: /compact journey steps/i });
    expect(feed).toBeDefined();
    expect(screen.getByText('Lead Creation')).toBeDefined();
  });

  it('renders error boundary fallback for invalid data without crashing', () => {
    const invalidData = { ...validStandardJourney, schemaVersion: 'invalid.version' } as any;

    render(<LoanJourneyVisualizer data={invalidData} />);

    expect(screen.getByRole('alert', { name: /loan journey visualizer data error/i })).toBeDefined();
    expect(screen.getByText(/loan journey data contract validation failed/i)).toBeDefined();
  });

  it('renders custom error fallback if provided by consumer', () => {
    const invalidData = { ...validStandardJourney, schemaVersion: 'bad' } as any;

    render(
      <LoanJourneyVisualizer
        data={invalidData}
        errorFallback={(errors) => (
          <div data-testid="custom-error">Encountered {errors.length} error(s)</div>
        )}
      />
    );

    expect(screen.getByTestId('custom-error')).toBeDefined();
    expect(screen.getByText(/encountered 1 error\(s\)/i)).toBeDefined();
  });

  it('handles light and dark themes via data attribute', () => {
    const { container: darkContainer } = render(
      <LoanJourneyVisualizer data={validMinimalJourney} theme="dark" />
    );
    expect(darkContainer.querySelector('[data-ljv-theme="dark"]')).toBeDefined();

    const { container: lightContainer } = render(
      <LoanJourneyVisualizer data={validMinimalJourney} theme="light" />
    );
    expect(lightContainer.querySelector('[data-ljv-theme="light"]')).toBeDefined();
  });

  it('supports keyboard navigation via Enter key to select stage', () => {
    const handleStageSelect = vi.fn();
    render(<LoanJourneyVisualizer data={validMinimalJourney} onStageSelect={handleStageSelect} />);

    const stageInit = screen.getByRole('button', { name: /step 1: initiation/i });
    fireEvent.keyDown(stageInit, { key: 'Enter' });

    expect(handleStageSelect).toHaveBeenCalledTimes(1);
    expect(handleStageSelect.mock.calls[0][0].id).toBe('stage_init');
  });
});
