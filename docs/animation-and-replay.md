# Animation and replay

## Replay model
Replay walks through `execution.events` in `sequence` order. `buildReplaySnapshots(model)` precomputes, for every step, the state the journey had at that point:
- stage and activity statuses
- which connectors were traversed
- which rework cycles were visible
- the current node
- attempts so far

Rendering a step reads its snapshot (O(1)) and never replays history from the start.

### State machine (`core/replay/replay.ts`)

```
idle ──play/start──▶ playing ──tick (last step)──▶ ended
 ▲                    │  ▲                          │
 │                pause  play                  play/restart
stop                  ▼  │                          │
 └─────────────────  paused ◀────next/prev/seek─────┘
```

| Action | Effect |
|---|---|
| `play` | From idle or ended, starts at step 0. From paused, resumes. |
| `pause` | Pauses; only valid while playing. |
| `next` / `prev` / `seek(i)` | Move to that step and pause. `seek` is clamped and rounded. |
| `restart` | Step 0, playing. |
| `stop` | Back to idle; the live journey is shown again. |
| `speed(x)` | Any finite x > 0. The UI offers 0.5×, 1×, 2×, 4×. |

Step dwell is `stepMs / speed`, with `stepMs` defaulting to 1,400 ms. Sent-back, resubmitted and rejected steps dwell 1.6× longer. The floor is 120 ms. The timer is a single `setTimeout`, cleared on every transition and on unmount.

The reducer is pure and unit-tested. The component exposes it through:
- the replay bar (play/pause, previous/next, a scrubber slider, speed, close)
- the imperative handle (`ref.current.replay.*`)
- `onReplayChange({ phase, index, total, speed, eventId })`, for syncing a `JourneyTimeline` through `activeEventId`

### During replay
- Stages not reached yet render as ghosts. Connectors draw in as they are traversed. Rework excursions appear when their cycle starts.
- With `followCamera` (the default), the camera eases to each step's node. If the node is already comfortably visible, the camera stays put. Collapsed stages expand automatically when an activity step is reached.
- The live region announces each step (see [accessibility](accessibility.md#screen-reader-announcements)).
- The live journey is untouched; closing replay returns to it.

## Animations

| Effect | Technique | Cost |
|---|---|---|
| Camera pan/zoom/tween | `requestAnimationFrame` writing `transform` on the world element | compositor only; no React renders |
| Connector draw-in | SVG `pathLength=1` + `stroke-dashoffset` transition | paint of that path |
| Active connector flow | `stroke-dashoffset` keyframes on active edges only | continuous repaint of 1–3 paths |
| Current-stage pulse | CSS keyframes on `transform`/`opacity` | compositor |
| Packet along the active edge | CSS `offset-path` | continuous, small |
| Card hover/selection | transitions on `transform`, `box-shadow`, `border-color` | short |
| Drawer and dialog | transitions on `transform` and `opacity`, with an exit phase before unmount | short |

All of these respect reduced motion (see [accessibility](accessibility.md#motion)). The continuous effects are limited to the active edge and the current node, so their cost does not grow with journey size.
