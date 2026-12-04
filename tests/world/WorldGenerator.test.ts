import { describe, expect, it } from 'vitest';
import { findSpawn, generateWorld } from '../../src/world/WorldGenerator';
import { Terrain } from '../../src/world/Terrain';

const dump = (seed: number) => {
  const m = generateWorld(64, 64, seed);
  return Array.from({ length: 64 * 64 }, (_, i) => m.get(i % 64, Math.floor(i / 64))).join('');
};

describe('world generation', () => {
  it('is deterministic for a seed', () => expect(dump(5)).toBe(dump(5)));
  it('differs between seeds', () => expect(dump(5)).not.toBe(dump(6)));
  it('produces varied terrain on the full map', () => {
    const m = generateWorld(256, 256, 1337);
    const seen = new Set<Terrain>();
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) seen.add(m.get(x, y));
    expect(seen.size).toBeGreaterThanOrEqual(5);
  });
  it('spawns on a walkable tile', () => {
    const m = generateWorld(256, 256, 1337);
    const s = findSpawn(m);
    expect(m.isWalkable(s.x, s.y)).toBe(true);
  });
  it('treats outside the map as blocked', () => {
    expect(generateWorld(8, 8, 1).isWalkable(-1, 0)).toBe(false);
  });
});
