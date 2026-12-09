import { describe, expect, it } from 'vitest';
import { buildJourneyModel } from '../src/core/model/model';
import { buildReplaySnapshots, initialReplayState, replayReducer, stepDuration, type ReplayAction, type ReplayState } from '../src/core/replay/replay';
import { scenarioActiveUnderwriting, scenarioRejected, scenarioRepeatedExecution, scenarioSentBack } from '../src/fixtures';

const run = (total: number, actions: ReplayAction[]): ReplayState => actions.reduce(replayReducer, initialReplayState(total));

describe('replay state machine', () => {
  it('plays through every step and ends on the last event', () => {
    let s = run(3, [{ type: 'start' }]);
    expect(s).toMatchObject({ phase: 'playing', index: 0 });
    s = replayReducer(s, { type: 'tick' });
    s = replayReducer(s, { type: 'tick' });
    expect(s).toMatchObject({ phase: 'playing', index: 2 });
    s = replayReducer(s, { type: 'tick' });
    expect(s).toMatchObject({ phase: 'ended', index: 2 });
    expect(replayReducer(s, { type: 'tick' })).toBe(s);
  });

  it('pauses, resumes and ignores ticks while paused', () => {
    const s = run(5, [{ type: 'start' }, { type: 'tick' }, { type: 'pause' }, { type: 'tick' }]);
    expect(s).toMatchObject({ phase: 'paused', index: 1 });
    expect(replayReducer(s, { type: 'play' })).toMatchObject({ phase: 'playing', index: 1 });
    expect(replayReducer(s, { type: 'toggle' })).toMatchObject({ phase: 'playing' });
  });

  it('steps with previous/next and clamps at the ends', () => {
    expect(run(4, [{ type: 'start' }, { type: 'prev' }])).toMatchObject({ phase: 'paused', index: 0 });
    expect(run(4, [{ type: 'start' }, { type: 'next' }, { type: 'next' }])).toMatchObject({ phase: 'paused', index: 2 });
    expect(run(2, [{ type: 'start' }, { type: 'next' }, { type: 'next' }])).toMatchObject({ phase: 'ended', index: 1 });
  });

  it('restarts from the first event, including after the end', () => {
    expect(run(2, [{ type: 'start' }, { type: 'tick' }, { type: 'tick' }, { type: 'play' }])).toMatchObject({ phase: 'playing', index: 0 });
    expect(run(4, [{ type: 'start' }, { type: 'tick' }, { type: 'restart' }])).toMatchObject({ phase: 'playing', index: 0 });
  });

  it('handles empty and single-event histories', () => {
    expect(run(0, [{ type: 'start' }, { type: 'next' }, { type: 'tick' }])).toMatchObject({ phase: 'idle', index: -1 });
    expect(run(1, [{ type: 'start' }, { type: 'tick' }])).toMatchObject({ phase: 'ended', index: 0 });
  });

  it('seeks with clamping and resets on data replacement', () => {
    expect(run(10, [{ type: 'start' }, { type: 'seek', index: 99 }])).toMatchObject({ index: 9 });
    expect(run(10, [{ type: 'start' }, { type: 'seek', index: -4 }])).toMatchObject({ index: 0, phase: 'paused' });
    expect(run(10, [{ type: 'speed', speed: 2 }, { type: 'start' }, { type: 'reset', total: 3 }])).toEqual({ phase: 'idle', index: -1, total: 3, speed: 2 });
  });

  it('rejects invalid speeds', () => {
    expect(run(3, [{ type: 'speed', speed: 0 }]).speed).toBe(1);
    expect(run(3, [{ type: 'speed', speed: Number.NaN }]).speed).toBe(1);
  });

  it('is deterministic for the same input', () => {
    const actions: ReplayAction[] = [{ type: 'start' }, { type: 'tick' }, { type: 'pause' }, { type: 'next' }, { type: 'play' }, { type: 'tick' }];
    expect(run(8, actions)).toEqual(run(8, actions));
  });
});

describe('replay snapshots', () => {
  it('follows the actual execution order including activities', () => {
    const m = buildJourneyModel(scenarioActiveUnderwriting);
    const snaps = buildReplaySnapshots(m);
    expect(snaps).toHaveLength(m.events.length);
    expect(snaps.map((s) => s.focusActivityKey ?? s.focusStageId)).toEqual([
      'lead_creation', 'qde', 'dde', 'cgt', 'house_visit', 'credit_underwriting',
      'credit_underwriting/uw_credit_score', 'credit_underwriting/uw_bureau_report', 'credit_underwriting/uw_foir_analysis', 'credit_underwriting/uw_financial_check',
    ]);
    expect(snaps[2]!.stageStatus.has('cgt')).toBe(false);
    expect(snaps[2]!.enteredVia).toBe('qde->dde');
  });

  it('shows rework cycles appearing at their send-back events', () => {
    const m = buildJourneyModel(scenarioSentBack);
    const snaps = buildReplaySnapshots(m);
    const first = snaps.findIndex((s) => s.visibleCycles.has('rc-124-1'));
    const second = snaps.findIndex((s) => s.visibleCycles.has('rc-124-2'));
    expect(m.events[first]!.kind).toBe('sent_back');
    expect(second).toBeGreaterThan(first);
    expect(snaps[first]!.stageStatus.get('credit_underwriting')!.id).toBe('SENT_BACK');
    expect(snaps[first + 1]!.stageStatus.get('credit_underwriting')!.id).toBe('IN_PROGRESS');
  });

  it('replays repeated stages as separate traversals', () => {
    const snaps = buildReplaySnapshots(buildJourneyModel(scenarioRepeatedExecution));
    const entries = snaps.filter((s) => s.enteredVia).map((s) => s.enteredVia);
    expect(entries.filter((e) => e === 'credit_underwriting->grt')).toHaveLength(2);
    expect(entries).toContain('grt->credit_underwriting');
  });

  it('ends on the rejection', () => {
    const m = buildJourneyModel(scenarioRejected);
    const last = buildReplaySnapshots(m).at(-1)!;
    expect(last.stageStatus.get('credit_underwriting')!.id).toBe('REJECTED');
  });

  it('dwells longer on rework and terminal steps', () => {
    const m = buildJourneyModel(scenarioSentBack);
    const sentBack = m.events.findIndex((e) => e.kind === 'sent_back');
    expect(stepDuration(m, sentBack, 1000, 1)).toBeGreaterThan(stepDuration(m, 0, 1000, 1));
    expect(stepDuration(m, 0, 1000, 2)).toBe(500);
  });
});
