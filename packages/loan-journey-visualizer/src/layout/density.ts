import type { LayoutDimensions } from './layoutEngine';

/**
 * Responsive density tiers for the swimlane canvas.
 *
 * The tier is derived from the width of the visualizer container (not the
 * browser viewport) so that an SDK instance embedded in a narrow sidebar on a
 * wide monitor still receives an appropriate representation.
 *
 * - `regular`: rich rectangular stage cards (desktop / laptop)
 * - `compact`: narrower cards with secondary metadata removed (tablet)
 * - `mini`:    status "tiles" with short codes; details on selection (phone)
 */
export type DensityTier = 'regular' | 'compact' | 'mini';

export const DENSITY_BREAKPOINTS = {
  /** Below this container width the canvas uses the `compact` tier. */
  compact: 1024,
  /** Below this container width the canvas uses the `mini` tier. */
  mini: 640,
} as const;

export interface DensityConfig {
  /** Layout dimensions passed to the LayoutEngine. */
  layout: Partial<LayoutDimensions>;
  /** Pixel width of the pinned swimlane header rail when expanded. */
  railWidth: number;
  /** Whether the header rail starts collapsed in this tier. */
  collapseRailByDefault: boolean;
  /** Vertical offset (from the stage top) where connectors attach. */
  anchorY: number;
  /** Edge length of the square status tile in the `mini` tier. */
  tileSize: number;
}

/** Width of the collapsed header rail (glance view). */
export const RAIL_COLLAPSED_WIDTH = 52;
/** Height of the rail top bar; lanes are rendered below it. */
export const RAIL_TOP_BAR_HEIGHT = 36;

/**
 * Lane header width inside the LayoutEngine is 0 because the pinned rail is
 * rendered as a screen-space overlay. The canvas content is offset by the rail
 * width instead, so cards can never slide underneath the rail at low zoom.
 */
export const DENSITY_TIERS: Record<DensityTier, DensityConfig> = {
  regular: {
    layout: { colWidth: 248, colGap: 64, laneHeaderWidth: 0, baseRowHeight: 176, extraExpandedHeight: 0 },
    railWidth: 220,
    collapseRailByDefault: false,
    anchorY: 30,
    tileSize: 0,
  },
  compact: {
    layout: { colWidth: 200, colGap: 48, laneHeaderWidth: 0, baseRowHeight: 160, extraExpandedHeight: 0 },
    railWidth: 184,
    collapseRailByDefault: false,
    anchorY: 28,
    tileSize: 0,
  },
  mini: {
    layout: { colWidth: 84, colGap: 28, laneHeaderWidth: 0, baseRowHeight: 160, extraExpandedHeight: 0 },
    railWidth: 200,
    collapseRailByDefault: true,
    anchorY: 24,
    tileSize: 48,
  },
};

export function getDensityTier(containerWidth: number): DensityTier {
  // An unmeasured container (0) keeps the richest representation.
  if (!containerWidth || containerWidth <= 0) return 'regular';
  if (containerWidth < DENSITY_BREAKPOINTS.mini) return 'mini';
  if (containerWidth < DENSITY_BREAKPOINTS.compact) return 'compact';
  return 'regular';
}
