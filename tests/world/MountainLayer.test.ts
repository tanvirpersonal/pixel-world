import { describe, expect, it } from 'vitest';
import { MountainLayer } from '../../src/world/MountainLayer';
import { Terrain } from '../../src/world/Terrain';
import { findSpawn, generateWorld } from '../../src/world/WorldGenerator';

describe('MountainLayer', () => {
  const map = generateWorld(256, 256, 1337);
  const layer = new MountainLayer(map, 1337, 16);

  it('puts engine mountains into the game map', () => {
    let owned = 0, high = 0;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const t = map.get(x, y);
        const isMountain = t === Terrain.Foothills || t === Terrain.Mountain || t === Terrain.Peak;
        // Lower slopes are plain game terrain; only rock and snow belong to the engine.
        expect(layer.owns(x, y)).toBe(isMountain);
        if (isMountain) owned++;
        expect(layer.levelAt(x, y) > 0).toBe(isMountain);
        if (layer.levelAt(x, y) > 1) high++;
      }
    }
    expect(owned).toBeGreaterThan(500);
    expect(high).toBeGreaterThan(0);
  });

  it('keeps a walkable spawn', () => {
    const s = findSpawn(map);
    expect(map.isWalkable(s.x, s.y)).toBe(true);
  });
});
