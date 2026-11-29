/**
 * Screen-space geometry shared by the swimlane background bands and the pinned
 * lane headers.
 *
 * Coordinate model:
 * - Both the band track (canvas side) and the header track (rail side) have their
 *   origin at the bottom edge of the rail title bar (`RAIL_TOP_BAR_HEIGHT` below the
 *   top of the canvas) and are translated vertically by the same `view.y`.
 * - Within that shared origin a lane occupies `[bound.top * zoom, (bound.top + bound.height) * zoom)`.
 *
 * Because both tracks use the same origin and the same transform, a header is always
 * aligned with its band; the only difference is the deliberate visual inset below.
 */

/** Gap between a lane band edge and its header card (visual spacing, not a correction). */
export const LANE_HEADER_INSET = 4;
/** Smallest rendered header height; very small lanes still show a usable header. */
export const LANE_HEADER_MIN_HEIGHT = 32;

export interface LaneBounds {
  top: number;
  height: number;
}

export interface LaneBox {
  top: number;
  height: number;
}

/** Lane band box relative to the shared lanes origin (before the vertical pan transform). */
export function laneBandBox(bound: LaneBounds, zoom: number): LaneBox {
  return { top: bound.top * zoom, height: bound.height * zoom };
}

/** Lane header box relative to the same origin: the band box inset on both edges. */
export function laneHeaderBox(bound: LaneBounds, zoom: number): LaneBox {
  const band = laneBandBox(bound, zoom);
  return {
    top: band.top + LANE_HEADER_INSET,
    height: Math.max(LANE_HEADER_MIN_HEIGHT, band.height - LANE_HEADER_INSET * 2),
  };
}

/** Transform applied to both lane tracks for a vertical pan offset. */
export function laneTrackTransform(viewY: number): string {
  return `translate3d(0, ${viewY}px, 0)`;
}

/** Index of the lane containing canvas-space `y`, or -1 when outside every lane. */
export function laneIndexAt(bounds: readonly LaneBounds[], y: number): number {
  for (let i = 0; i < bounds.length; i += 1) {
    const b = bounds[i];
    if (y >= b.top && y < b.top + b.height) return i;
  }
  return -1;
}
