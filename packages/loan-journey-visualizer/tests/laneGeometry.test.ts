import { describe, it, expect } from 'vitest';
import {
  LANE_HEADER_INSET,
  LANE_HEADER_MIN_HEIGHT,
  laneBandBox,
  laneHeaderBox,
  laneIndexAt,
  laneTrackTransform,
} from '../src/layout/laneGeometry';

const lanes = [
  { top: 0, height: 176 },
  { top: 176, height: 418 },
  { top: 594, height: 176 },
];

describe('lane geometry (header ↔ band alignment)', () => {
  it.each([0.25, 0.4, 0.75, 1, 1.15, 1.6, 2])('keeps every header inside its band at zoom %s', (zoom) => {
    for (const bound of lanes) {
      const band = laneBandBox(bound, zoom);
      const header = laneHeaderBox(bound, zoom);
      expect(header.top - band.top).toBeCloseTo(LANE_HEADER_INSET, 10);
      if (band.height - LANE_HEADER_INSET * 2 >= LANE_HEADER_MIN_HEIGHT) {
        expect(band.top + band.height - (header.top + header.height)).toBeCloseTo(LANE_HEADER_INSET, 10);
      } else {
        expect(header.height).toBe(LANE_HEADER_MIN_HEIGHT);
      }
    }
  });

  it('scales lane positions linearly from the shared origin (first lane starts at 0)', () => {
    expect(laneBandBox(lanes[0], 1.5).top).toBe(0);
    expect(laneBandBox(lanes[1], 1.5)).toEqual({ top: 264, height: 627 });
  });

  it('uses one transform for both lane tracks, driven only by the vertical pan', () => {
    expect(laneTrackTransform(-120.5)).toBe('translate3d(0, -120.5px, 0)');
    expect(laneTrackTransform(0)).toBe('translate3d(0, 0px, 0)');
  });

  it('finds the lane containing a canvas-space y (drop-target hit testing)', () => {
    expect(laneIndexAt(lanes, 0)).toBe(0);
    expect(laneIndexAt(lanes, 175.9)).toBe(0);
    expect(laneIndexAt(lanes, 176)).toBe(1);
    expect(laneIndexAt(lanes, 769)).toBe(2);
    expect(laneIndexAt(lanes, -1)).toBe(-1);
    expect(laneIndexAt(lanes, 770)).toBe(-1);
  });
});
