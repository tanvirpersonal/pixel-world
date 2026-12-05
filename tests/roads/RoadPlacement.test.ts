import { describe, expect, it } from 'vitest';
import { RoadManager } from '../../src/roads/RoadManager';
import { applyRoadStroke, nextRoadMode, tileLine } from '../../src/roads/RoadPlacement';

describe('road placement', () => {
  it('draws gap-free lines in any direction', () => {
    for (const end of [{ x: 5, y: 0 }, { x: -4, y: -7 }, { x: 3, y: 3 }, { x: 0, y: 0 }]) {
      const line = tileLine({ x: 0, y: 0 }, end);
      expect(line.at(-1)).toEqual(end);
      expect(line.length).toBe(Math.abs(end.x) + Math.abs(end.y) + 1);
      for (let i = 1; i < line.length; i++) {
        expect(Math.abs(line[i].x - line[i - 1].x) + Math.abs(line[i].y - line[i - 1].y)).toBe(1);
      }
    }
  });

  it('builds, erases and ignores strokes when off', () => {
    const roads = new RoadManager();
    const a = { x: 0, y: 0 }, b = { x: 3, y: 0 };
    expect(applyRoadStroke(roads, 'off', a, b)).toBe(0);
    expect(applyRoadStroke(roads, 'build', a, b)).toBe(4);
    expect(applyRoadStroke(roads, 'erase', a, { x: 1, y: 0 })).toBe(2);
    expect(roads.size).toBe(2);
  });

  it('cycles modes', () => {
    expect(nextRoadMode('off')).toBe('build');
    expect(nextRoadMode('build')).toBe('erase');
    expect(nextRoadMode('erase')).toBe('off');
  });
});
