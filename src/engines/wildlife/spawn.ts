import { Terrain } from '../../world/Terrain';
import type { TileMap } from '../../world/TileMap';
import { hash2 } from '../../world/WorldGenerator';
import { createAnimal } from './ecology';
import type { AnimalEntity, NewSpecies } from './types';

/** Places the engine's species in the same 16-tile cells as the original wildlife. */

const CELL = 16;
type Entry = readonly [NewSpecies, number];

const TABLE: Partial<Record<Terrain, readonly Entry[]>> = {
  [Terrain.Grass]: [['grasshopper', 3], ['bee', 4], ['zebra', 3], ['lion', 2], ['squirrel', 2], ['hedgehog', 2], ['frog', 3], ['eagle', 2]],
  [Terrain.Forest]: [['squirrel', 3], ['owl', 2], ['spider', 2], ['salamander', 3], ['hedgehog', 2], ['bat', 4], ['frog', 2]],
  [Terrain.Sand]: [['lizard', 3], ['crab', 4], ['turtle', 2], ['duck', 3], ['crocodile', 2]],
  [Terrain.Water]: [['duck', 4], ['salmon', 4], ['turtle', 2], ['crocodile', 1], ['frog', 3]],
  [Terrain.DeepWater]: [['salmon', 4], ['pufferfish', 2]],
  [Terrain.Foothills]: [['eagle', 2], ['lizard', 2], ['bat', 3]],
  [Terrain.Mountain]: [['eagle', 2]],
};

export interface AnimalGroup {
  readonly groupId: string;
  readonly species: NewSpecies;
  readonly anchorTx: number;
  readonly anchorTy: number;
  readonly count: number;
  readonly seed: number;
}

export function animalGroupsInRect(
  map: TileMap,
  seed: number,
  minTx: number,
  minTy: number,
  maxTx: number,
  maxTy: number,
): AnimalGroup[] {
  const groups: AnimalGroup[] = [];
  for (let cy = Math.floor(minTy / CELL); cy <= Math.floor(maxTy / CELL); cy++) {
    for (let cx = Math.floor(minTx / CELL); cx <= Math.floor(maxTx / CELL); cx++) {
      if (hash2(cx, cy, seed + 8803) > 0.65) continue;
      const anchorTx = cx * CELL + 2 + Math.floor(hash2(cx, cy, seed + 8819) * 12);
      const anchorTy = cy * CELL + 2 + Math.floor(hash2(cx, cy, seed + 8831) * 12);
      if (!map.inBounds(anchorTx, anchorTy)) continue;
      const entries = TABLE[map.get(anchorTx, anchorTy) as Terrain];
      if (!entries) continue;
      const [species, max] = entries[Math.floor(hash2(cx, cy, seed + 8837) * entries.length)];
      groups.push({
        groupId: `wild:${cx},${cy}`,
        species,
        anchorTx,
        anchorTy,
        count: Math.max(1, Math.ceil(max * (0.5 + hash2(cx, cy, seed + 8849) * 0.5))),
        seed: Math.floor(hash2(cx, cy, seed + 8861) * 0x7fffffff),
      });
    }
  }
  return groups;
}

export function createAnimalsForGroup(group: AnimalGroup, tileSize: number): AnimalEntity[] {
  const home = { x: (group.anchorTx + 0.5) * tileSize, y: (group.anchorTy + 0.5) * tileSize };
  return Array.from({ length: group.count }, (_, i) => {
    const s = (group.seed + i * 977) >>> 0;
    const angle = hash2(i, s, 11) * Math.PI * 2;
    const radius = 4 + hash2(i, s, 23) * 20;
    const animal = createAnimal(group.species, `${group.groupId}#${i}`, home.x + Math.cos(angle) * radius, home.y + Math.sin(angle) * radius, s, { home });
    // Groups of two or more always contain both sexes.
    if (i < 2) animal.life!.sex = i === 0 ? 'f' : 'm';
    return animal;
  });
}
