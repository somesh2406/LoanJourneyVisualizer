import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LoanJourneyVisualizer } from '../src/components/LoanJourneyVisualizer';
import { validStandardJourney, validSentBackJourney } from '../src/fixtures';

describe('Multi-Instance DOM Isolation', () => {
  it('renders two visualizers concurrently without colliding SVG marker IDs', () => {
    const { container } = render(
      <div>
        <div data-testid="visualizer-1">
          <LoanJourneyVisualizer data={validStandardJourney} />
        </div>
        <div data-testid="visualizer-2">
          <LoanJourneyVisualizer data={validSentBackJourney} />
        </div>
      </div>
    );

    // Both visualizers should render their own regions
    const regions = screen.getAllByRole('region', { name: 'Loan Journey Process Visualizer' });
    expect(regions).toHaveLength(2);

    // Find all SVG marker elements across the container
    const markers = container.querySelectorAll('marker');
    expect(markers.length).toBeGreaterThan(0);

    // Collect all marker IDs and ensure there are no duplicate IDs
    const markerIds = Array.from(markers).map((m) => m.getAttribute('id')).filter(Boolean);
    const uniqueIds = new Set(markerIds);
    expect(uniqueIds.size).toBe(markerIds.length);

    // Ensure markers have distinct instance-prefixed identifiers
    const instancePrefixes = new Set(markerIds.map((id) => (id as string).split('-arrow-')[0]));
    expect(instancePrefixes.size).toBeGreaterThanOrEqual(2);
  });
});
