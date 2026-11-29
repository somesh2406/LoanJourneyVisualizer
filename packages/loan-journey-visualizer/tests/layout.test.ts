import { describe, it, expect } from 'vitest';
import { LayoutEngine } from '../src/layout/layoutEngine';
import { standardProcessDefinition, validMinimalJourney } from '../src/fixtures';

describe('LayoutEngine', () => {
  it('computes positive dimensions and coordinates for standard process definition', () => {
    const engine = new LayoutEngine(standardProcessDefinition);
    const dims = engine.getDimensions();

    expect(dims.totalWidth).toBeGreaterThan(1500);
    expect(dims.totalHeight).toBeGreaterThan(600);

    const stage0 = engine.getStageCoordinates(0, 'field_officer');
    const stage1 = engine.getStageCoordinates(1, 'field_officer');
    const stage5 = engine.getStageCoordinates(5, 'credit_manager');

    expect(stage1.x).toBeGreaterThan(stage0.x);
    expect(stage5.y).toBeGreaterThan(stage0.y);
  });

  it('adjusts swimlane bounds when a stage is expanded', () => {
    const unexpanded = new LayoutEngine(standardProcessDefinition, {});
    const expanded = new LayoutEngine(standardProcessDefinition, { credit_underwriting: true });

    const unexpandedLane3 = unexpanded.getSwimlaneBounds(3);
    const expandedLane3 = expanded.getSwimlaneBounds(3);

    expect(expandedLane3.top).toBeGreaterThan(unexpandedLane3.top);
  });

  it('dynamically sizes swimlanes for arbitrary stage expansion in lane 0', () => {
    // In standardProcessDefinition, 'lead_creation' is in swimlane 'field_officer' (index 0)
    const unexpanded = new LayoutEngine(standardProcessDefinition, {});
    const expandedLane0 = new LayoutEngine(standardProcessDefinition, { lead_creation: true });

    const unexpandedLane1 = unexpanded.getSwimlaneBounds(1);
    const expandedLane1 = expandedLane0.getSwimlaneBounds(1);

    expect(expandedLane1.top).toBeGreaterThan(unexpandedLane1.top);
  });

  it('supports multiple simultaneous expansions across different swimlanes', () => {
    const unexpanded = new LayoutEngine(standardProcessDefinition, {});
    const multiExpanded = new LayoutEngine(standardProcessDefinition, {
      lead_creation: true, // Lane 0
      credit_underwriting: true, // Lane 2
    });

    const unexpandedLane3 = unexpanded.getSwimlaneBounds(3);
    const multiLane3 = multiExpanded.getSwimlaneBounds(3);

    // Both lane 0 and lane 2 expanded, so lane 3 is shifted down by both extra heights
    expect(multiLane3.top).toBeGreaterThan(unexpandedLane3.top + 300);
  });

  it('adapts total dimensions when header rail is collapsed', () => {
    const expandedRail = new LayoutEngine(standardProcessDefinition, {}, { isHeaderRailCollapsed: false });
    const collapsedRail = new LayoutEngine(standardProcessDefinition, {}, { isHeaderRailCollapsed: true });

    expect(collapsedRail.getDimensions().laneHeaderWidth).toBe(52);
    expect(expandedRail.getDimensions().laneHeaderWidth).toBe(220);
    expect(collapsedRail.getDimensions().totalWidth).toBeLessThan(expandedRail.getDimensions().totalWidth);
  });

  it('calculates genuine fit-to-view zoom level based on container bounds', () => {
    const engine = new LayoutEngine(standardProcessDefinition);

    // Large desktop container (2560x1440)
    const largeFit = engine.calculateFit(2560, 1440);
    expect(largeFit.zoom).toBeGreaterThanOrEqual(0.6);
    expect(largeFit.zoom).toBeLessThanOrEqual(1.0);

    // Laptop container (1280x800)
    const laptopFit = engine.calculateFit(1280, 800);
    expect(laptopFit.zoom).toBeLessThan(largeFit.zoom);
    expect(laptopFit.zoom).toBeGreaterThanOrEqual(0.4);

    // Zero/invalid container bounds returns default 1
    const invalidFit = engine.calculateFit(0, 0);
    expect(invalidFit.zoom).toBe(1);
  });

  it('works with minimal journey with 1 swimlane', () => {
    const engine = new LayoutEngine(validMinimalJourney.journey);
    const dims = engine.getDimensions();

    expect(dims.totalWidth).toBeGreaterThan(0);
    const stage0 = engine.getStageCoordinates(0, 'ops');
    expect(stage0.x).toBeGreaterThan(0);
    expect(stage0.y).toBeGreaterThan(0);
  });
});
