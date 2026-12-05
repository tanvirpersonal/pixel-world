import { describe, expect, it } from 'vitest';
import { ROAD_E, ROAD_N, ROAD_S, ROAD_W, RoadManager } from '../../src/roads/RoadManager';

describe('RoadManager', () => {
  it('adds and removes tiles, including negative coordinates', () => {
    const roads = new RoadManager();
    expect(roads.add(-5, -9)).toBe(true);
    expect(roads.add(-5, -9)).toBe(false);
    expect(roads.has(-5, -9)).toBe(true);
    expect(roads.remove(-5, -9)).toBe(true);
    expect(roads.remove(-5, -9)).toBe(false);
    expect(roads.size).toBe(0);
  });

  it('rejects blocked and non-integer tiles', () => {
    const roads = new RoadManager((x) => x >= 0);
    expect(roads.add(-1, 0)).toBe(false);
    expect(roads.add(0.5, 0)).toBe(false);
    expect(roads.add(0, 0)).toBe(true);
  });

  it('updates the connection mask from neighbours', () => {
    const roads = new RoadManager();
    roads.add(0, 0);
    expect(roads.connections(0, 0)).toBe(0);
    for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) roads.add(x, y);
    expect(roads.connections(0, 0)).toBe(ROAD_N | ROAD_E | ROAD_S | ROAD_W);
    expect(roads.connections(1, 0)).toBe(ROAD_W);
    roads.remove(0, -1);
    expect(roads.connections(0, 0)).toBe(ROAD_E | ROAD_S | ROAD_W);
  });

  it('round-trips through serialize and load', () => {
    const a = new RoadManager();
    a.add(2, 3);
    a.add(3, 3);
    const b = new RoadManager();
    b.add(9, 9);
    b.load(JSON.parse(JSON.stringify(a.serialize())));
    expect(b.size).toBe(2);
    expect(b.connections(2, 3)).toBe(ROAD_E);
    b.load();
    expect(b.size).toBe(0);
  });
});
