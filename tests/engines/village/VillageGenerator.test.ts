import { describe, expect, it } from 'vitest';
import { generateVillageLayout } from '../../../src/engines/village/VillageGenerator';
import { hash2 } from '../../../src/world/WorldGenerator';
import { Terrain } from '../../../src/world/Terrain';
import { TileMap } from '../../../src/world/TileMap';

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

  it('places four separated homes with doors facing connected roads from all cardinal directions', () => {
    const layout = generateVillageLayout(flatWorld(), 12345, 64 * 16, 64 * 16, 16)!;
    expect(layout.houses).toHaveLength(4);
    expect(new Set(layout.houses.map(h => h.doorSide))).toEqual(new Set(['north', 'south', 'east', 'west']));
    const roads = new Set(layout.roads.map(r => `${r.x},${r.y}`));
    expect(layout.roads.length).toBeGreaterThan(20);
    for (const house of layout.houses) {
      const hx = Math.floor(house.x / 16), hy = Math.floor(house.y / 16) - 1;
      const entrance = house.doorSide === 'south' ? [hx, hy + 2]
        : house.doorSide === 'north' ? [hx, hy - 2]
        : house.doorSide === 'east' ? [hx + 2, hy] : [hx - 2, hy];
      expect(roads.has(`${entrance[0]},${entrance[1]}`)).toBe(true);
      for (let y = hy - 1; y <= hy + 1; y++) {
        for (let x = hx - 1; x <= hx + 1; x++) expect(roads.has(`${x},${y}`)).toBe(false);
      }
    }
    for (let i = 0; i < layout.houses.length; i++) for (let j = i + 1; j < layout.houses.length; j++) {
      expect(Math.hypot(layout.houses[i].x - layout.houses[j].x, layout.houses[i].y - layout.houses[j].y)).toBeGreaterThanOrEqual(6 * 16);
    }
  });

  it('produces the same layout for the same seed and terrain', () => {
    const first = generateVillageLayout(flatWorld(), 77, 512, 512, 16)!;
    const second = generateVillageLayout(flatWorld(), 77, 512, 512, 16)!;
    expect(second.houses).toEqual(first.houses);
    expect(second.roads).toEqual(first.roads);
  });
});
