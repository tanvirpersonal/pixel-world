import type { MountainContext } from './MountainContext';
import { deriveSeed, hash01 } from './MountainNoise';
import type { TerrainGrid } from './MountainTerrain';
import {
  GroundKind,
  MountainZone,
  TileFlag,
  type WildlifeHabitat,
  type WildlifeSpawn,
  type WildlifeSpecies,
} from './MountainTypes';

export const WILDLIFE_CELL = 16;

interface SpeciesRule {
  species: WildlifeSpecies;
  habitat: WildlifeHabitat;
  salt: number;
  prob: readonly [number, number, number, number, number, number];
  count: readonly [number, number];
  radius: number;
  accept: (g: TerrainGrid, i: number, steep: number, cliff: number) => boolean;
}

const MEADOW: ReadonlySet<number> = new Set([GroundKind.Grass, GroundKind.Meadow, GroundKind.ForestFloor]);
const BARE: ReadonlySet<number> = new Set([GroundKind.Rock, GroundKind.Scree, GroundKind.Dirt]);

const RULES: readonly SpeciesRule[] = [
  {
    species: 'mountain_goat',
    habitat: 'cliff',
    salt: 101,
    prob: [0, 0, 0, 0.5, 0.22, 0],
    count: [2, 6],
    radius: 10,
    accept: (g, i, steep, cliff) => g.slope[i] >= steep * 0.5 && g.slope[i] <= cliff * 1.4 && g.ground[i] !== GroundKind.Water,
  },
  {
    species: 'eagle',
    habitat: 'nest',
    salt: 113,
    prob: [0, 0, 0, 0.22, 0.28, 0.35],
    count: [1, 2],
    radius: 24,
    accept: (g, i) => (g.flags[i] & (TileFlag.Cliff | TileFlag.Ridge)) !== 0,
  },
  {
    species: 'bear',
    habitat: 'forest',
    salt: 127,
    prob: [0, 0, 0.22, 0, 0, 0],
    count: [1, 2],
    radius: 12,
    accept: (g, i, steep) => g.ground[i] === GroundKind.ForestFloor && g.slope[i] < steep,
  },
  {
    species: 'deer',
    habitat: 'meadow',
    salt: 131,
    prob: [0, 0.4, 0.25, 0, 0, 0],
    count: [2, 5],
    radius: 8,
    accept: (g, i, steep) => MEADOW.has(g.ground[i]) && g.slope[i] < steep * 0.8,
  },
  {
    species: 'wolf',
    habitat: 'forest',
    salt: 139,
    prob: [0, 0, 0.14, 0.1, 0, 0],
    count: [2, 4],
    radius: 14,
    accept: (g, i, steep) => g.ground[i] !== GroundKind.Water && g.slope[i] < steep,
  },
  {
    species: 'marmot',
    habitat: 'alpine',
    salt: 149,
    prob: [0, 0, 0, 0.32, 0, 0],
    count: [3, 8],
    radius: 5,
    accept: (g, i, steep) => BARE.has(g.ground[i]) && g.slope[i] < steep * 0.7,
  },
  {
    species: 'snow_hare',
    habitat: 'snowfield',
    salt: 157,
    prob: [0, 0, 0, 0, 0.28, 0],
    count: [1, 3],
    radius: 8,
    accept: (g, i, steep) => (g.ground[i] === GroundKind.Snow || g.ground[i] === GroundKind.FrozenRock) && g.slope[i] < steep,
  },
];

/** Spawn/habitat data only. One candidate per species per 16x16 cell; no animal simulation. */
export function generateWildlife(ctx: MountainContext, grid: TerrainGrid, cx: number, cy: number): WildlifeSpawn[] {
  const { cfg } = ctx;
  const S = cfg.chunkTiles;
  const ox = cx * S;
  const oy = cy * S;
  const sd = deriveSeed(cfg.seed, 0xb1);
  const out: WildlifeSpawn[] = [];

  for (let cj = 0; cj < S / WILDLIFE_CELL; cj++) {
    for (let ci = 0; ci < S / WILDLIFE_CELL; ci++) {
      const cellX = ox / WILDLIFE_CELL + ci;
      const cellY = oy / WILDLIFE_CELL + cj;
      for (const rule of RULES) {
        const li = ci * WILDLIFE_CELL + Math.floor(hash01(cellX, cellY, sd + rule.salt + 1) * WILDLIFE_CELL);
        const lj = cj * WILDLIFE_CELL + Math.floor(hash01(cellX, cellY, sd + rule.salt + 2) * WILDLIFE_CELL);
        const idx = lj * S + li;
        const zone = grid.zone[idx] as MountainZone;
        const p = rule.prob[zone] * cfg.wildlifeDensity;
        if (p <= 0 || hash01(cellX, cellY, sd + rule.salt) >= p) continue;
        if (!rule.accept(grid, idx, cfg.slope.steep, cfg.slope.cliff)) continue;
        const tx = ox + li;
        const ty = oy + lj;
        const span = rule.count[1] - rule.count[0] + 1;
        const minCount = rule.count[0];
        out.push({
          id: `wl-${rule.species}-${tx}-${ty}`,
          species: rule.species,
          habitat: rule.habitat,
          tx,
          ty,
          x: (tx + 0.5) * cfg.tileSize,
          y: (ty + 0.5) * cfg.tileSize,
          zone,
          radiusTiles: rule.radius,
          minCount,
          maxCount: minCount + Math.floor(hash01(tx, ty, sd + rule.salt + 3) * span),
        });
      }
    }
  }
  return out;
}
