import { describe, expect, it } from 'vitest';
import { Terrain } from '../../src/world/Terrain';
import { generateWorld, isMountainTerrain } from '../../src/world/WorldGenerator';

describe('base mountain tiles', () => {
  it('generates mountain ranges with foothills, mountain slopes, and smoothed alpine peaks', () => {
    const map = generateWorld(256, 256, 1337);
    const counts = new Map<Terrain, number>();
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const t = map.get(x, y);
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }

    expect(counts.get(Terrain.Foothills) ?? 0).toBeGreaterThan(200);
    expect(counts.get(Terrain.Mountain) ?? 0).toBeGreaterThan(100);
    expect(counts.get(Terrain.Peak) ?? 0).toBeGreaterThan(10);

    // Smoothing removes isolated 1-tile mountain spikes and crowns peaks inside massifs.
    for (let y = 1; y < 255; y++) {
      for (let x = 1; x < 255; x++) {
        const t = map.get(x, y);
        if (!isMountainTerrain(t)) continue;
        const neighbors =
          Number(isMountainTerrain(map.get(x - 1, y))) +
          Number(isMountainTerrain(map.get(x + 1, y))) +
          Number(isMountainTerrain(map.get(x, y - 1))) +
          Number(isMountainTerrain(map.get(x, y + 1)));
        expect(neighbors).toBeGreaterThanOrEqual(t === Terrain.Peak ? 3 : 1);
      }
    }
  });
});
