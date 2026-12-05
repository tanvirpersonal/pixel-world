import { describe, expect, it } from 'vitest';
import { generateVillageLayout } from '../../src/npc/VillageGenerator';
import { hash2 } from '../../src/world/WorldGenerator';
import { Terrain } from '../../src/world/Terrain';
import { TileMap } from '../../src/world/TileMap';

function flatWorld(): TileMap {
  const map = new TileMap(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) map.set(x, y, Terrain.Grass);
  return map;
}

describe('deterministic village generation', () => {
  it('places a village at the player spawn only for the one-percent seed roll', () => {
    const map = flatWorld();
    const spawnSeed = Array.from({ length: 5000 }, (_, i) => i + 1).find(seed => hash2(seed, 0, 9001) < 0.01)!;
    const awaySeed = Array.from({ length: 5000 }, (_, i) => i + 1).find(seed => hash2(seed, 0, 9001) >= 0.01)!;
    const atSpawn = generateVillageLayout(map, spawnSeed, 64 * 16, 64 * 16, 16)!;
    const away = generateVillageLayout(map, awaySeed, 64 * 16, 64 * 16, 16)!;
    expect(atSpawn.centerX).toBe(64.5 * 16);
    expect(atSpawn.centerY).toBe(64.5 * 16);
    expect(Math.hypot(away.centerX - 64.5 * 16, away.centerY - 64.5 * 16)).toBeGreaterThan(8 * 16);
  });

  it('keeps house footprints separated and gives each house a connected road-facing entrance', () => {
    const layout = generateVillageLayout(flatWorld(), 12345, 64 * 16, 64 * 16, 16)!;
    expect(layout.houses).toHaveLength(4);
    for (let i = 1; i < layout.houses.length; i++) {
      expect(Math.abs(layout.houses[i].x - layout.houses[i - 1].x)).toBeGreaterThanOrEqual(6 * 16 - 1);
    }
    const roads = new Set(layout.roads.map(r => `${r.x},${r.y}`));
    expect(layout.roads.length).toBeGreaterThan(20);
    for (const house of layout.houses) {
      const hx = Math.floor(house.x / 16), hy = Math.floor(house.y / 16);
      const doorRoadY = house.doorSide === 'south' ? hy + 1 : hy - 2;
      expect(roads.has(`${hx},${doorRoadY}`)).toBe(true);
      for (let y = hy - 1; y <= hy + 1; y++) {
        for (let x = hx - 1; x <= hx + 1; x++) expect(roads.has(`${x},${y}`)).toBe(false);
      }
    }
  });

  it('produces the same layout for the same seed and terrain', () => {
    const first = generateVillageLayout(flatWorld(), 77, 512, 512, 16)!;
    const second = generateVillageLayout(flatWorld(), 77, 512, 512, 16)!;
    expect(second.houses).toEqual(first.houses);
    expect(second.roads).toEqual(first.roads);
  });
});
