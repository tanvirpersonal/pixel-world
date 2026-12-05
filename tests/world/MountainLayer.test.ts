import { describe, expect, it } from 'vitest';
import { MountainEngine } from '../../src/engines/mountain';
import { MountainLayer } from '../../src/world/MountainLayer';
import { Terrain } from '../../src/world/Terrain';
import { findSpawn, generateWorld } from '../../src/world/WorldGenerator';

describe('MountainLayer', () => {
  const map = generateWorld(256, 256, 1337);
  const layer = new MountainLayer(map, 1337, 16);

  it('puts engine mountains into the game map', () => {
    let owned = 0, blocked = 0;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const t = map.get(x, y);
        const isMountain = t === Terrain.Foothills || t === Terrain.Mountain || t === Terrain.Peak;
        expect(layer.owns(x, y)).toBe(isMountain);
        if (isMountain) owned++;
        if (isMountain && !map.isWalkable(x, y)) blocked++;
      }
    }
    expect(owned).toBeGreaterThan(500);
    expect(blocked).toBeGreaterThan(0);
  });

  it('harvests a mountain tree only once', () => {
    const T = 16;
    const engine = MountainEngine.create({ seed: 1337, widthTiles: 256, heightTiles: 256 });
    const tree = engine
      .vegetationIn({ minTx: 0, minTy: 0, maxTx: 255, maxTy: 255 })
      .find((v) => v.kind === 'pine' && layer.owns(Math.floor(v.x / T), Math.floor(v.y / T)))!;
    // Zero reach beyond the tree base, so only this plant can be picked.
    expect(layer.harvest(tree.x, tree.y, 0, 0, 0.5)).toBeGreaterThan(0);
    expect(layer.harvest(tree.x, tree.y, 0, 0, 0.5)).toBe(0);
  });

  it('keeps a walkable spawn', () => {
    const s = findSpawn(map);
    expect(map.isWalkable(s.x, s.y)).toBe(true);
  });
});
