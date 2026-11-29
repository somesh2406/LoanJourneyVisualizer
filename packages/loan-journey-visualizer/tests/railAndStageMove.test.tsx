import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { LoanJourneyVisualizer } from '../src/components/LoanJourneyVisualizer';
import { RAIL_TOP_BAR_HEIGHT } from '../src/layout/density';
import { validStandardJourney } from '../src/fixtures';
import type { LoanJourneyData, StageMoveEvent } from '../src/types';

const lanes = validStandardJourney.journey.swimlanes;

function stageNode(container: HTMLElement, stageId: string): HTMLElement {
  const node = container.querySelector<HTMLElement>(`[data-ljv-stage-id="${stageId}"]`);
  if (!node) throw new Error(`stage ${stageId} not rendered`);
  return node;
}

describe('Swimlane header rail structure', () => {
  it('renders the title bar as a fixed region followed by a separate lane-header viewport', () => {
    const { container } = render(<LoanJourneyVisualizer data={validStandardJourney} />);
    const rail = container.querySelector('.ljv-pinned-header-rail') as HTMLElement;
    const bar = rail.querySelector('.ljv-rail-top-bar') as HTMLElement;
    const viewport = rail.querySelector('.ljv-rail-lanes') as HTMLElement;

    expect(rail.firstElementChild).toBe(bar);
    expect(bar.nextElementSibling).toBe(viewport);
    // Every lane header lives inside the clipped viewport, none inside the title bar.
    const headers = rail.querySelectorAll('.ljv-lane-header');
    expect(headers).toHaveLength(lanes.length);
    headers.forEach((header) => {
      expect(viewport.contains(header)).toBe(true);
      expect(bar.contains(header)).toBe(false);
    });
  });

  it('defines the title-bar height once (TS constant → CSS custom property)', () => {
    const { container } = render(<LoanJourneyVisualizer data={validStandardJourney} />);
    const canvas = container.querySelector('.ljv-canvas-scroll') as HTMLElement;
    expect(canvas.style.getPropertyValue('--ljv-rail-top-bar-height')).toBe(`${RAIL_TOP_BAR_HEIGHT}px`);
  });

  it('drives the band track and the header track with the same transform', () => {
    const { container } = render(<LoanJourneyVisualizer data={validStandardJourney} />);
    const bandTrack = container.querySelector('.ljv-lane-track') as HTMLElement;
    const headerTrack = container.querySelector('.ljv-rail-track') as HTMLElement;
    expect(bandTrack.style.transform).not.toBe('');
    expect(headerTrack.style.transform).toBe(bandTrack.style.transform);
  });

  it('keeps the same structure when the rail is collapsed', () => {
    const { container } = render(<LoanJourneyVisualizer data={validStandardJourney} />);
    fireEvent.click(screen.getByRole('button', { name: /collapse headers to glance view/i }));
    const rail = container.querySelector('.ljv-pinned-header-rail') as HTMLElement;
    expect(rail.classList.contains('is-collapsed')).toBe(true);
    expect(rail.firstElementChild?.classList.contains('ljv-rail-top-bar')).toBe(true);
    expect(rail.querySelectorAll('.ljv-rail-lanes .ljv-lane-header')).toHaveLength(lanes.length);
  });
});

describe('Moving stages between swimlanes (opt-in)', () => {
  it('is disabled by default: no drag handles, no keyboard move, no details control', () => {
    const { container } = render(<LoanJourneyVisualizer data={validStandardJourney} />);
    expect(container.querySelector('[data-ljv-draggable]')).toBeNull();
    const stage = validStandardJourney.journey.stages[0];
    fireEvent.click(stageNode(container, stage.id));
    expect(within(screen.getByRole('dialog')).queryByRole('combobox')).toBeNull();
  });

  it('marks stages (not sub-activities) as drag handles when onStageMove is provided', () => {
    const { container } = render(<LoanJourneyVisualizer data={validStandardJourney} onStageMove={() => undefined} />);
    const handles = container.querySelectorAll('[data-ljv-draggable]');
    expect(handles).toHaveLength(validStandardJourney.journey.stages.length);
    handles.forEach((handle) => expect(handle.hasAttribute('data-ljv-stage-id')).toBe(true));
    expect(container.querySelector('.ljv-subactivity-item[data-ljv-draggable]')).toBeNull();
  });

  it('moves a stage to the adjacent lane with Alt+ArrowDown / Alt+ArrowUp (keyboard alternative)', () => {
    const onStageMove = vi.fn();
    const { container } = render(<LoanJourneyVisualizer data={validStandardJourney} onStageMove={onStageMove} />);
    const stage = validStandardJourney.journey.stages.find((s) => s.swimlane === lanes[1].id)!;
    const node = stageNode(container, stage.id);

    fireEvent.keyDown(node, { key: 'ArrowDown', altKey: true });
    expect(onStageMove).toHaveBeenCalledTimes(1);
    expect(onStageMove.mock.calls[0][0]).toMatchObject({
      fromSwimlaneId: lanes[1].id,
      toSwimlaneId: lanes[2].id,
      source: 'keyboard',
    });

    fireEvent.keyDown(node, { key: 'ArrowUp', altKey: true });
    expect(onStageMove.mock.calls[1][0]).toMatchObject({ toSwimlaneId: lanes[0].id, source: 'keyboard' });
    // Plain arrows / Enter keep their existing meaning (no move).
    fireEvent.keyDown(node, { key: 'ArrowDown' });
    expect(onStageMove).toHaveBeenCalledTimes(2);
  });

  it('does not move past the first or last lane', () => {
    const onStageMove = vi.fn();
    const { container } = render(<LoanJourneyVisualizer data={validStandardJourney} onStageMove={onStageMove} />);
    const first = validStandardJourney.journey.stages.find((s) => s.swimlane === lanes[0].id)!;
    fireEvent.keyDown(stageNode(container, first.id), { key: 'ArrowUp', altKey: true });
    expect(onStageMove).not.toHaveBeenCalled();
  });

  it('offers a single-pointer alternative in the details panel and lets the owner apply the move', () => {
    const events: StageMoveEvent[] = [];
    function Controlled() {
      const [data, setData] = useState<LoanJourneyData>(validStandardJourney);
      return (
        <LoanJourneyVisualizer
          data={data}
          onStageMove={(event) => {
            events.push(event);
            setData((d) => ({
              ...d,
              journey: {
                ...d.journey,
                stages: d.journey.stages.map((s) => (s.id === event.stage.id ? { ...s, swimlane: event.toSwimlaneId } : s)),
              },
            }));
          }}
        />
      );
    }
    const { container } = render(<Controlled />);
    const stage = validStandardJourney.journey.stages[0];
    fireEvent.click(stageNode(container, stage.id));
    const select = within(screen.getByRole('dialog')).getByRole('combobox') as HTMLSelectElement;
    expect(select.value).toBe(stage.swimlane);
    const target = lanes.find((l) => l.id !== stage.swimlane)!;
    fireEvent.change(select, { target: { value: target.id } });

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ fromSwimlaneId: stage.swimlane, toSwimlaneId: target.id, source: 'details' });
    // The owner applied the change: the control reflects the new lane.
    expect((within(screen.getByRole('dialog')).getByRole('combobox') as HTMLSelectElement).value).toBe(target.id);
  });
});
