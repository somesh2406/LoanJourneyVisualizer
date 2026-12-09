import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { JourneyInsights, JourneyStatusSummary, JourneyTimeline, LoanJourneyVisualizer, type JourneyData, type JourneyVisualizerHandle } from '../src';
import { journeyFixtures, scenarioActiveUnderwriting, scenarioDisbursed, scenarioRejected, scenarioSentBack } from '../src/fixtures';

const NOW = '2026-11-24T18:00:00+05:30';
const fixture = (id: string) => journeyFixtures.find((f) => f.id === id)!.data;

describe('LoanJourneyVisualizer (full)', () => {
  it('renders every stage as a labelled, focusable control and marks the current one', () => {
    render(<LoanJourneyVisualizer data={scenarioActiveUnderwriting} now={NOW} motion="reduced" />);
    const canvas = screen.getByRole('region', { name: /journey/i });
    const stages = within(canvas).getAllByRole('button', { name: /^Stage \d+ of 11:/ });
    expect(stages).toHaveLength(11);
    expect(within(canvas).getByRole('button', { name: /Stage 6 of 11: Credit Underwriting, In progress.*current position/ })).toBeInTheDocument();
    // status is never colour-only: the label carries it
    expect(within(canvas).getByRole('button', { name: /Stage 1 of 11: Lead Creation, Completed/ })).toBeInTheDocument();
  });

  it('shows the validation error state instead of throwing, and reports issues', () => {
    const onValidationError = vi.fn();
    const bad = { ...scenarioActiveUnderwriting, schemaVersion: '1.0' } as unknown as JourneyData;
    render(<LoanJourneyVisualizer data={bad} onValidationError={onValidationError} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/could not be displayed/);
    expect(onValidationError).toHaveBeenCalledTimes(1);
    expect(onValidationError.mock.calls[0]![0]).toMatchObject({ valid: false, errors: [expect.objectContaining({ code: 'version' })] });
  });

  it('accepts a custom error fallback', () => {
    render(<LoanJourneyVisualizer data={{} as JourneyData} errorFallback={(issues) => <p>custom {issues.length > 0 ? 'issues' : 'none'}</p>} />);
    expect(screen.getByText('custom issues')).toBeInTheDocument();
  });

  it('opens stage details, closes on Escape and returns focus to the stage', async () => {
    const user = userEvent.setup();
    const onStageSelect = vi.fn();
    render(<LoanJourneyVisualizer data={scenarioSentBack} now={NOW} motion="reduced" onStageSelect={onStageSelect} />);
    const stage = screen.getByRole('button', { name: /Stage 6 of 11: Credit Underwriting/ });
    await user.click(stage);
    const dialog = await screen.findByRole('dialog', { name: 'Credit Underwriting' });
    expect(within(dialog).getByRole('tab', { name: /Rework/ })).toBeInTheDocument();
    expect(onStageSelect).toHaveBeenCalledWith(expect.objectContaining({ stageId: 'credit_underwriting', attempts: 2 }));
    await user.keyboard('{Escape}');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 250));
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(stage).toHaveFocus();
  });

  it('switches detail tabs with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<LoanJourneyVisualizer data={scenarioSentBack} now={NOW} motion="reduced" />);
    await user.click(screen.getByRole('button', { name: /Stage 6 of 11: Credit Underwriting/ }));
    const dialog = await screen.findByRole('dialog');
    const overview = within(dialog).getByRole('tab', { name: 'Overview' });
    overview.focus();
    await user.keyboard('{ArrowRight}');
    expect(within(dialog).getByRole('tab', { name: /Activities/ })).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getAllByRole('button', { name: /FOIR Analysis/ }).length).toBeGreaterThan(0);
  });

  it('describes a rejection with the terminal stage and reason', async () => {
    const user = userEvent.setup();
    render(<LoanJourneyVisualizer data={scenarioRejected} now={NOW} motion="reduced" />);
    expect(screen.getByRole('button', { name: /Credit Underwriting, Rejected.*journey ended here/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Group Recognition Test.*not reached/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Credit Underwriting, Rejected/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Rejection reason/)).toBeInTheDocument();
  });

  it('expands and collapses all activities through the imperative handle', () => {
    const ref = createRef<JourneyVisualizerHandle>();
    render(<LoanJourneyVisualizer ref={ref} data={scenarioActiveUnderwriting} now={NOW} motion="reduced" defaultExpanded="none" />);
    expect(screen.queryByRole('list', { name: /Credit Underwriting activities/ })).not.toBeInTheDocument();
    act(() => ref.current!.expandAll());
    expect(screen.getByRole('list', { name: /Credit Underwriting activities/ })).toBeInTheDocument();
    act(() => ref.current!.collapseAll());
    expect(screen.queryByRole('list', { name: /Credit Underwriting activities/ })).not.toBeInTheDocument();
  });

  it('toggles one stage with its disclosure button', async () => {
    const user = userEvent.setup();
    render(<LoanJourneyVisualizer data={scenarioActiveUnderwriting} now={NOW} motion="reduced" defaultExpanded="none" />);
    const toggle = screen.getByRole('button', { name: /Show 6 activities of Credit Underwriting/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(screen.getByRole('button', { name: /Hide 6 activities of Credit Underwriting/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: /Activity 4 of 6: Financial Check, In progress, current/ })).toBeInTheDocument();
  });

  it('drives replay step by step and returns to the live view', async () => {
    const user = userEvent.setup();
    const onReplayChange = vi.fn();
    render(<LoanJourneyVisualizer data={scenarioSentBack} now={NOW} motion="reduced" onReplayChange={onReplayChange} />);
    await user.click(screen.getByRole('button', { name: /Replay/ }));
    const bar = screen.getByRole('group', { name: 'Replay controls' });
    const slider = within(bar).getByRole('slider');
    expect(slider).toHaveValue('0');
    expect(slider).toHaveAccessibleName('Replay position');
    await user.click(within(bar).getByRole('button', { name: 'Pause replay' }));
    await user.click(within(bar).getByRole('button', { name: 'Next event' }));
    expect(slider).toHaveValue('1');
    expect(slider).toHaveAttribute('aria-valuetext', expect.stringMatching(/^Step 2 of 11/));
    // Stages after the replay position read as not reached yet
    expect(screen.getByRole('button', { name: /Stage 11 of 11: Disbursement, not reached yet at this replay step/ })).toBeInTheDocument();
    expect(onReplayChange).toHaveBeenLastCalledWith(expect.objectContaining({ phase: 'paused', index: 1, total: 11 }));
    await user.click(within(bar).getByRole('button', { name: /Exit replay/ }));
    expect(screen.queryByRole('group', { name: 'Replay controls' })).not.toBeInTheDocument();
  });

  it('announces where the journey is in the plain-language dialog', async () => {
    const user = userEvent.setup();
    render(<LoanJourneyVisualizer data={scenarioActiveUnderwriting} now={NOW} motion="reduced" />);
    await user.click(screen.getByRole('button', { name: /Where is it/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Where is it?' });
    expect(within(dialog).getByText('Currently at')).toBeInTheDocument();
    expect(within(dialog).getAllByText(/Financial Check/).length).toBeGreaterThan(0);
  });

  it('keeps element ids unique across several instances', () => {
    const { container } = render(
      <>
        <LoanJourneyVisualizer data={scenarioActiveUnderwriting} now={NOW} motion="reduced" />
        <LoanJourneyVisualizer data={scenarioSentBack} now={NOW} motion="reduced" />
        <JourneyInsights data={scenarioSentBack} now={NOW} />
        <JourneyInsights data={scenarioActiveUnderwriting} now={NOW} />
      </>,
    );
    const ids = [...container.querySelectorAll('[id]')].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    const markers = [...container.querySelectorAll('marker')].map((m) => m.id);
    expect(new Set(markers).size).toBe(markers.length);
  });

  it('renders every bundled fixture without errors', () => {
    const spy = vi.spyOn(console, 'error');
    for (const f of journeyFixtures) {
      const { unmount } = render(<LoanJourneyVisualizer data={f.data} now={NOW} motion="reduced" />);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      unmount();
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it('cleans up timers and listeners on unmount', () => {
    vi.useFakeTimers();
    try {
      const { unmount } = render(<LoanJourneyVisualizer data={scenarioSentBack} now={NOW} motion="reduced" replay={{ autoPlay: true }} />);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('card and compact variants', () => {
  it('card summarises the position and opens the full journey in a dialog', async () => {
    const user = userEvent.setup();
    render(<LoanJourneyVisualizer data={scenarioSentBack} variant="card" now={NOW} motion="reduced" />);
    const card = screen.getByRole('article');
    expect(within(card).getByText('Currently at')).toBeInTheDocument();
    expect(within(card).getByText(/2 rework/)).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: /Open journey/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('button', { name: /^Stage \d+ of 11:/ })).toHaveLength(11);
  });

  it('renders stage details inside the journey while fullscreen, so the dialog is visible', async () => {
    const user = userEvent.setup();
    render(<LoanJourneyVisualizer data={scenarioSentBack} variant="card" now={NOW} motion="reduced" />);
    await user.click(screen.getByRole('button', { name: /Open journey/ }));
    const full = await screen.findByRole('dialog');

    // Not fullscreen: details are portaled to document.body like any other dialog.
    await user.click(within(full).getByRole('button', { name: /Stage 6 of 11: Credit Underwriting/ }));
    const before = await screen.findByRole('dialog', { name: 'Credit Underwriting' });
    expect(before.closest('.ljv-full')).toBeNull();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Credit Underwriting' })).not.toBeInTheDocument();

    // Fullscreen: only the fullscreen element's subtree is painted, so details must render inside it.
    // jsdom has no Fullscreen API, which exercises the CSS fallback; the portal target is the same element.
    await user.click(within(full).getByRole('button', { name: 'Enter fullscreen' }));
    const root = full.querySelector<HTMLElement>('.ljv-full[data-fullscreen]');
    expect(root).not.toBeNull();
    await user.click(within(root!).getByRole('button', { name: /Stage 6 of 11: Credit Underwriting/ }));
    const details = await screen.findByRole('dialog', { name: 'Credit Underwriting' });
    expect(root!.contains(details)).toBe(true);
  });

  it('card defers to onOpenFullView when provided', async () => {
    const user = userEvent.setup();
    const onOpenFullView = vi.fn();
    render(<LoanJourneyVisualizer data={scenarioDisbursed} variant="card" onOpenFullView={onOpenFullView} />);
    await user.click(screen.getByRole('button', { name: /Open journey/ }));
    expect(onOpenFullView).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('compact lists stages in order with status in the accessible name', async () => {
    const user = userEvent.setup();
    render(<LoanJourneyVisualizer data={scenarioRejected} variant="compact" now={NOW} motion="reduced" />);
    const list = screen.getByRole('list', { name: 'Journey stages' });
    const buttons = within(list).getAllByRole('button', { name: /^Stage \d+:/ });
    expect(buttons).toHaveLength(11);
    expect(buttons[5]).toHaveAccessibleName(/Stage 6: Credit Underwriting, Rejected/);
    expect(screen.getByRole('note')).toHaveTextContent(/Journey terminated/);
    await user.click(buttons[0]!);
    expect(await screen.findByRole('dialog', { name: 'Lead Creation' })).toBeInTheDocument();
  });

  it('auto switches to compact in a narrow container', () => {
    const ro = globalThis.ResizeObserver;
    class Narrow {
      constructor(private cb: ResizeObserverCallback) {}
      observe(target: Element) {
        this.cb([{ target, contentRect: { width: 360, height: 700 } } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    }
    const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')!;
    globalThis.ResizeObserver = Narrow as unknown as typeof ResizeObserver;
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 360 });
    try {
      render(<LoanJourneyVisualizer data={scenarioActiveUnderwriting} variant="auto" now={NOW} motion="reduced" />);
      expect(screen.getByRole('list', { name: 'Journey stages' })).toBeInTheDocument();
    } finally {
      globalThis.ResizeObserver = ro;
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', width);
    }
  });
});

describe('companion components', () => {
  it('timeline lists events chronologically and filters rework', async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();
    render(<JourneyTimeline data={scenarioSentBack} onSelectionChange={onSelectionChange} />);
    const list = screen.getByRole('list', { name: 'Events' });
    const items = within(list).getAllByRole('listitem').filter((li) => li.classList.contains('ljv-tl-item'));
    expect(items).toHaveLength(scenarioSentBack.execution.events.length);
    await user.click(screen.getByRole('radio', { name: /Rework/ }));
    const reworkItems = within(screen.getByRole('list', { name: 'Events' }))
      .getAllByRole('listitem')
      .filter((li) => li.classList.contains('ljv-tl-item'));
    expect(reworkItems.length).toBeGreaterThan(0);
    expect(reworkItems.length).toBeLessThan(items.length);
    await user.click(within(reworkItems[0]!).getByRole('button', { name: /in the journey/ }));
    expect(onSelectionChange).toHaveBeenCalledWith(expect.objectContaining({ stageId: 'credit_underwriting' }));
  });

  it('timeline shows an empty state for a journey without events', () => {
    render(<JourneyTimeline data={fixture('empty')} />);
    expect(screen.getByText(/No events recorded/)).toBeInTheDocument();
  });

  it('insights never shows SLA without targets, and shows it when targets exist', () => {
    const { unmount } = render(<JourneyInsights data={scenarioSentBack} now={NOW} />);
    expect(screen.queryByRole('heading', { name: 'SLA' })).not.toBeInTheDocument();
    expect(screen.getByText('Rework reasons')).toBeInTheDocument();
    unmount();
    render(<JourneyInsights data={fixture('fast-track')} now={NOW} />);
    expect(screen.getByRole('heading', { name: 'SLA' })).toBeInTheDocument();
  });

  it('insights states unmeasurable durations instead of inventing them', () => {
    render(<JourneyInsights data={fixture('sparse')} now={NOW} />);
    expect(screen.queryByText(/NaN|undefined/)).not.toBeInTheDocument();
  });

  it('status summary names the current stage, activity and waiting reason', () => {
    render(<JourneyStatusSummary data={scenarioActiveUnderwriting} now={NOW} />);
    expect(screen.getByText('Currently at')).toBeInTheDocument();
    expect(screen.getAllByText(/Credit Underwriting/).length).toBeGreaterThan(0);
    expect(screen.getByText('Waiting for')).toBeInTheDocument();
  });

  it('does not log or inject journey content as HTML', () => {
    const log = vi.spyOn(console, 'log');
    const data = structuredClone(scenarioActiveUnderwriting);
    data.execution.events[0]!.description = '<img src=x onerror="window.__pwned=1">';
    const { container } = render(<JourneyTimeline data={data} />);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('<img src=x onerror="window.__pwned=1">')).toBeInTheDocument();
    expect(log).not.toHaveBeenCalled();
  });
});

describe('keyboard on the canvas', () => {
  it('moves focus between stages with the arrow keys', () => {
    render(<LoanJourneyVisualizer data={scenarioActiveUnderwriting} now={NOW} motion="reduced" defaultExpanded="none" />);
    const first = screen.getByRole('button', { name: /Stage 1 of 11/ });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(screen.getByRole('button', { name: /Stage 2 of 11/ })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toHaveAccessibleName(/Stage 11 of 11/);
  });
});
