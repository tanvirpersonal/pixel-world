import { describe, expect, it } from 'vitest';
import { moveBox, normalize } from '../../src/player/PlayerMovement';
import { TileMap } from '../../src/world/TileMap';
import { Terrain } from '../../src/world/Terrain';

const walled = () => {
  const m = new TileMap(10, 10);
  for (let y = 0; y < 10; y++) m.set(5, y, Terrain.Water);
  return m;
};
const box = () => ({ x: 40, y: 40, halfW: 5, halfH: 4 });

describe('player movement', () => {
  it('moves freely on grass', () => {
    const b = box(); moveBox(walled(), b, 10, 5);
    expect(b.x).toBeCloseTo(50); expect(b.y).toBeCloseTo(45);
  });
  it('stops at water without tunnelling and slides along it', () => {
    const b = box(); moveBox(walled(), b, 500, 20);
    expect(b.x + b.halfW).toBeLessThanOrEqual(80.001);
    expect(b.x).toBeGreaterThan(73);
    expect(b.y).toBeCloseTo(60);
  });
  it('stays inside the map', () => {
    const b = box(); moveBox(walled(), b, -500, 0);
    expect(b.x - b.halfW).toBeGreaterThanOrEqual(0);
  });
  it('normalizes diagonals', () => {
    expect(Math.hypot(...normalize(1, 1))).toBeCloseTo(1);
    expect(normalize(0, 0)).toEqual([0, 0]);
  });
});
