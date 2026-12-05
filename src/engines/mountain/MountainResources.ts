import type { MountainContext } from './MountainContext';
import { deriveSeed, hash01 } from './MountainNoise';
import type { TerrainGrid } from './MountainTerrain';
import {
  GroundKind,
  MountainZone,
  TileFlag,
  type ExtractionBlock,
  type ResourceDeposit,
  type ResourceHazard,
  type ResourceRarity,
  type ResourceType,
} from './MountainTypes';

/** One candidate deposit per resource type per 8x8-tile cell, so deposits never cluster on one tile. */
export const RESOURCE_CELL = 8;

type Accept = (g: TerrainGrid, idx: number) => boolean;

interface Rule {
  type: ResourceType;
  salt: number;
  /** Placement probability per cell, indexed by MountainZone. */
  prob: readonly [number, number, number, number, number, number];
  min: number;
  max: number;
  accept: Accept;
}

const ROCKY: ReadonlySet<number> = new Set([GroundKind.Rock, GroundKind.Scree, GroundKind.Cliff, GroundKind.FrozenRock]);
const SOIL_ROCK: ReadonlySet<number> = new Set([GroundKind.Rock, GroundKind.Scree, GroundKind.Dirt]);

const RULES: readonly Rule[] = [
  {
    type: 'stone',
    salt: 11,
    prob: [0.04, 0.1, 0.18, 0.55, 0.35, 0.28],
    min: 200,
    max: 800,
    accept: (g, i) => {
      const gr = g.ground[i];
      if (gr === GroundKind.Water || gr === GroundKind.Snow || gr === GroundKind.Ice) return false;
      return g.zone[i] >= MountainZone.RockyHighlands || SOIL_ROCK.has(gr);
    },
  },
  {
    type: 'coal',
    salt: 23,
    prob: [0, 0.06, 0.22, 0.12, 0, 0],
    min: 120,
    max: 500,
    accept: (g, i) => SOIL_ROCK.has(g.ground[i]) || g.ground[i] === GroundKind.ForestFloor,
  },
  {
    type: 'iron',
    salt: 37,
    prob: [0, 0, 0.06, 0.3, 0.22, 0.1],
    min: 100,
    max: 400,
    accept: (g, i) => ROCKY.has(g.ground[i]),
  },
  {
    type: 'gold',
    salt: 53,
    prob: [0, 0, 0, 0.05, 0.07, 0.12],
    min: 20,
    max: 120,
    accept: (g, i) => ROCKY.has(g.ground[i]),
  },
  {
    type: 'snow_water',
    salt: 71,
    prob: [0, 0, 0, 0, 0.35, 0.25],
    min: 300,
    max: 1000,
    accept: (g, i) => g.snow[i] >= 140,
  },
];

function rarityFor(type: ResourceType, quantity: number, zone: MountainZone): ResourceRarity {
  switch (type) {
    case 'stone':
      return 'common';
    case 'coal':
      return quantity > 350 ? 'uncommon' : 'common';
    case 'iron':
      return zone === MountainZone.Summit || quantity > 300 ? 'rare' : 'uncommon';
    case 'gold':
      return zone === MountainZone.Summit || quantity > 90 ? 'epic' : 'rare';
    case 'snow_water':
      return zone === MountainZone.Summit ? 'uncommon' : 'common';
  }
}

/**
 * Deterministic resource placement for one chunk. Data only: no mining gameplay.
 * Rules are driven by terrain (zone, ground, slope, snow) and the owning mountain's resourceProfile.
 */
export function generateResources(ctx: MountainContext, grid: TerrainGrid, cx: number, cy: number): ResourceDeposit[] {
  const { cfg, layout } = ctx;
  const S = cfg.chunkTiles;
  const ox = cx * S;
  const oy = cy * S;
  const sd = deriveSeed(cfg.seed, 0xa1);
  const out: ResourceDeposit[] = [];

  for (let cj = 0; cj < S / RESOURCE_CELL; cj++) {
    for (let ci = 0; ci < S / RESOURCE_CELL; ci++) {
      const cellX = ox / RESOURCE_CELL + ci;
      const cellY = oy / RESOURCE_CELL + cj;
      const occupied = new Set<number>();
      for (const rule of RULES) {
        const li = ci * RESOURCE_CELL + Math.floor(hash01(cellX, cellY, sd + rule.salt + 1) * RESOURCE_CELL);
        const lj = cj * RESOURCE_CELL + Math.floor(hash01(cellX, cellY, sd + rule.salt + 2) * RESOURCE_CELL);
        const idx = lj * S + li;
        if (occupied.has(idx)) continue;
        const zone = grid.zone[idx] as MountainZone;
        const tx = ox + li;
        const ty = oy + lj;
        const ownerIdx = grid.owner[idx];
        const owner = ownerIdx >= 0
          ? (ctx.mountainAt ? ctx.mountainAt(tx, ty) : layout.mountains[ownerIdx])
          : null;
        const mult = owner ? owner.resourceProfile[rule.type] : 0.3;
        let p = rule.prob[zone] * mult * cfg.resourceDensity;
        if (rule.type === 'gold' && grid.flags[idx] & (TileFlag.Ridge | TileFlag.Cliff)) p *= 2;
        if (rule.type === 'iron' && grid.flags[idx] & TileFlag.Cliff) p *= 1.5;
        if (p <= 0 || hash01(cellX, cellY, sd + rule.salt) >= p) continue;
        if (!rule.accept(grid, idx)) continue;

        const qRoll = hash01(tx, ty, sd + rule.salt + 3);
        const quantity = Math.round((rule.min + (rule.max - rule.min) * Math.pow(qRoll, 1.5)) * (0.8 + 0.1 * zone));
        let blocked: ExtractionBlock | null = null;
        if (grid.flags[idx] & TileFlag.Stream) blocked = 'submerged';
        else if (grid.slope[idx] >= cfg.slope.walkable) blocked = 'too_steep';
        const hazard: ResourceHazard = zone === MountainZone.Summit ? 'extreme' : zone === MountainZone.SnowMountain ? 'cold' : 'none';

        occupied.add(idx);
        out.push({
          id: `res-${rule.type}-${tx}-${ty}`,
          type: rule.type,
          tx,
          ty,
          x: (tx + 0.5) * cfg.tileSize,
          y: (ty + 0.5) * cfg.tileSize,
          zone,
          quantity,
          rarity: rarityFor(rule.type, quantity, zone),
          extractable: blocked === null,
          blockedReason: blocked,
          hazard,
          mountainId: owner ? owner.id : null,
        });
      }
    }
  }
  return out;
}
