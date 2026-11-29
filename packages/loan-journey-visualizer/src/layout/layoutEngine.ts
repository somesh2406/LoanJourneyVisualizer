import { JourneyDefinition, StageDefinition, SwimlaneDefinition } from '../types';

export interface LayoutDimensions {
  colWidth: number;
  colGap: number;
  laneHeaderWidth: number;
  baseRowHeight: number;
  extraExpandedHeight: number;
  totalWidth: number;
  totalHeight: number;
  isHeaderRailCollapsed?: boolean;
}

export interface NodeCoordinates {
  x: number;
  y: number;
}

export const DEFAULT_LAYOUT: Omit<LayoutDimensions, 'totalWidth' | 'totalHeight'> = {
  colWidth: 240,
  colGap: 60,
  laneHeaderWidth: 220,
  baseRowHeight: 165,
  extraExpandedHeight: 180,
  isHeaderRailCollapsed: false,
};

/**
 * Calculates coordinates and dimensions for all swimlanes and stages dynamically.
 * Automatically adapts swimlane heights based on stage card expansions across any row.
 */
export class LayoutEngine {
  private swimlaneRowMap: Map<string, number> = new Map();
  private rowTopMap: Map<number, number> = new Map();
  private rowHeightMap: Map<number, number> = new Map();
  private dimensions: LayoutDimensions;

  constructor(
    private journey: JourneyDefinition,
    private expandedStages: Record<string, boolean> = {},
    customDims: Partial<LayoutDimensions> = {}
  ) {
    journey.swimlanes.forEach((lane, index) => {
      this.swimlaneRowMap.set(lane.id, index);
    });

    const colWidth = customDims.colWidth ?? DEFAULT_LAYOUT.colWidth;
    const colGap = customDims.colGap ?? DEFAULT_LAYOUT.colGap;
    const isHeaderRailCollapsed = customDims.isHeaderRailCollapsed ?? false;
    const laneHeaderWidth = customDims.laneHeaderWidth ?? (isHeaderRailCollapsed ? 52 : DEFAULT_LAYOUT.laneHeaderWidth);
    const baseRowHeight = customDims.baseRowHeight ?? DEFAULT_LAYOUT.baseRowHeight;
    const extraExpandedHeight = customDims.extraExpandedHeight ?? DEFAULT_LAYOUT.extraExpandedHeight;

    // Dynamically calculate row heights per swimlane based on stage card expansions
    let accumulatedTop = 0;
    journey.swimlanes.forEach((lane, index) => {
      const stagesInLane = journey.stages.filter((s) => s.swimlane === lane.id);
      let laneExtraHeight = 0;

      for (const stage of stagesInLane) {
        if (expandedStages[stage.id]) {
          const subActivityCount = stage.subActivities?.length || 0;
          const calculatedExtra = Math.max(extraExpandedHeight, 50 + subActivityCount * 32);
          laneExtraHeight = Math.max(laneExtraHeight, calculatedExtra);
        }
      }

      const laneHeight = baseRowHeight + laneExtraHeight;
      this.rowTopMap.set(index, accumulatedTop);
      this.rowHeightMap.set(index, laneHeight);
      accumulatedTop += laneHeight;
    });

    const totalWidth = laneHeaderWidth + 80 + journey.stages.length * (colWidth + colGap) + 160;
    const totalHeight = Math.max(accumulatedTop + 160, 600);

    this.dimensions = {
      colWidth,
      colGap,
      laneHeaderWidth,
      baseRowHeight,
      extraExpandedHeight,
      totalWidth,
      totalHeight,
      isHeaderRailCollapsed,
    };
  }

  getDimensions(): LayoutDimensions {
    return this.dimensions;
  }

  getSwimlaneRowIndex(laneId: string): number {
    return this.swimlaneRowMap.get(laneId) ?? 0;
  }

  getSwimlaneBounds(index: number): { top: number; height: number } {
    const top = this.rowTopMap.get(index) ?? (index * this.dimensions.baseRowHeight);
    const height = this.rowHeightMap.get(index) ?? this.dimensions.baseRowHeight;
    return { top, height };
  }

  getStageCoordinates(stageIndex: number, swimlaneId: string): NodeCoordinates {
    const x = this.dimensions.laneHeaderWidth + 40 + stageIndex * (this.dimensions.colWidth + this.dimensions.colGap);
    const rowIndex = this.getSwimlaneRowIndex(swimlaneId);
    const rowTop = this.rowTopMap.get(rowIndex) ?? (rowIndex * this.dimensions.baseRowHeight);
    const y = rowTop + 30;

    return { x, y };
  }

  /**
   * Genuine Fit-to-View calculation.
   * Calculates optimal zoom level and scroll offset to fit the entire journey
   * comfortably within the container viewport.
   */
  calculateFit(containerWidth: number, containerHeight: number, padding = 40): { zoom: number; scrollLeft: number; scrollTop: number } {
    if (containerWidth <= 0 || containerHeight <= 0) {
      return { zoom: 1, scrollLeft: 0, scrollTop: 0 };
    }

    const availableW = Math.max(100, containerWidth - padding * 2);
    const availableH = Math.max(100, containerHeight - padding * 2);

    const zoomX = availableW / this.dimensions.totalWidth;
    const zoomY = availableH / this.dimensions.totalHeight;

    // We prioritize horizontal fit with a sensible minimum readability clamp
    const calculatedZoom = Math.min(zoomX, zoomY, 1.0);
    const clampedZoom = Math.min(Math.max(calculatedZoom, 0.4), 1.2);

    return {
      zoom: Number(clampedZoom.toFixed(2)),
      scrollLeft: 0,
      scrollTop: 0,
    };
  }
}
