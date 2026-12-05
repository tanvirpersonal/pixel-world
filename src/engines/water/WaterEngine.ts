import type { Season } from '../../../pixel-trees/src/index.js';
import { Terrain } from '../../world/Terrain';
import type { TileMap } from '../../world/TileMap';
import { hash2 } from '../../world/WorldGenerator';
import {
  UnderwaterBiome,
  WaterSurfaceZone,
  type MarineCreatureSpawn,
  type MarineSpecies,
  type SeaResourceNode,
  type SeaResourceType,
  type WaterFeature,
  type WaterFeatureKind,
  type WaterRect,
  type WaterTile,
} from './WaterTypes';

const CHUNK_TILES = 16;

function smoothNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

function fbm(x: number, y: number, seed: number): number {
  return (
    smoothNoise(x / 20, y / 20, seed) * 0.62 +
    smoothNoise(x / 9, y / 9, seed + 17) * 0.28 +
    smoothNoise(x / 4, y / 4, seed + 53) * 0.1
  );
}

export interface WaterChunkData {
  cx: number;
  cy: number;
  shoreDist?: Uint8Array;
  features: WaterFeature[];
  resources: SeaResourceNode[];
  wildlife: MarineCreatureSpawn[];
}

export interface WaterEngineConfig {
  seed: number;
  tileSize: number;
  chunkTiles?: number;
  maxCachedChunks?: number;
}

export function isWaterTerrain(t: Terrain): boolean {
  return t === Terrain.Water || t === Terrain.DeepWater;
}

export class WaterEngine {
  readonly seed: number;
  readonly tileSize: number;
  readonly chunkTiles: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly infinite: boolean;
  private readonly maxCachedChunks: number;
  private readonly shoreDistance: Uint8Array;
  private readonly chunks = new Map<string, WaterChunkData>();

  constructor(private readonly map: TileMap, config: WaterEngineConfig) {
    this.seed = config.seed;
    this.tileSize = config.tileSize;
    this.chunkTiles = config.chunkTiles ?? CHUNK_TILES;
    this.widthTiles = map.width;
    this.heightTiles = map.height;
    this.infinite = map.infinite;
    this.maxCachedChunks = config.maxCachedChunks ?? 192;
    this.shoreDistance = this.infinite ? new Uint8Array(0) : this.computeShoreDistances();
  }

  static create(map: TileMap, config: WaterEngineConfig): WaterEngine {
    return new WaterEngine(map, config);
  }

  /** Multi-source BFS from land tiles to measure coastal distance in tiles (capped at 24). */
  private computeShoreDistances(): Uint8Array {
    const w = this.widthTiles;
    const h = this.heightTiles;
    const dist = new Uint8Array(w * h).fill(24);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!isWaterTerrain(this.map.get(x, y))) {
          const idx = y * w + x;
          dist[idx] = 0;
          queue[tail++] = idx;
        }
      }
    }

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    while (head < tail) {
      const idx = queue[head++];
      const d = dist[idx];
      if (d >= 23) continue;
      const x = idx % w;
      const y = (idx - x) / w;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (dist[nIdx] > d + 1) {
          dist[nIdx] = d + 1;
          queue[tail++] = nIdx;
        }
      }
    }

    return dist;
  }

  /** Local multi-source BFS around one infinite chunk to compute coastal distances (capped at 24). */
  private computeChunkShoreDistances(cx: number, cy: number): Uint8Array {
    const S = this.chunkTiles;
    const pad = 24;
    const W = S + pad * 2;
    const ox = cx * S - pad;
    const oy = cy * S - pad;
    const dist = new Uint8Array(W * W).fill(24);
    const queue = new Int32Array(W * W);
    let head = 0;
    let tail = 0;

    for (let wy = 0; wy < W; wy++) {
      for (let wx = 0; wx < W; wx++) {
        if (!isWaterTerrain(this.map.get(ox + wx, oy + wy))) {
          const idx = wy * W + wx;
          dist[idx] = 0;
          queue[tail++] = idx;
        }
      }
    }

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    while (head < tail) {
      const idx = queue[head++];
      const d = dist[idx];
      if (d >= 23) continue;
      const x = idx % W;
      const y = (idx - x) / W;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
        const nIdx = ny * W + nx;
        if (dist[nIdx] > d + 1) {
          dist[nIdx] = d + 1;
          queue[tail++] = nIdx;
        }
      }
    }

    const out = new Uint8Array(S * S);
    for (let ly = 0; ly < S; ly++) {
      const srcRow = (ly + pad) * W + pad;
      out.set(dist.subarray(srcRow, srcRow + S), ly * S);
    }
    return out;
  }

  isWaterAt(tx: number, ty: number): boolean {
    return this.map.inBounds(tx, ty) && isWaterTerrain(this.map.get(tx, ty));
  }

  shoreDistAt(tx: number, ty: number): number {
    if (!this.map.inBounds(tx, ty)) return 24;
    if (!this.infinite) return this.shoreDistance[ty * this.widthTiles + tx];
    const S = this.chunkTiles;
    const cx = Math.floor(tx / S);
    const cy = Math.floor(ty / S);
    const chunk = this.getChunk(cx, cy);
    return chunk.shoreDist![(ty - cy * S) * S + (tx - cx * S)];
  }

  tileAt(tx: number, ty: number): WaterTile {
    return this.tileAtWithShore(tx, ty, this.shoreDistAt(tx, ty));
  }

  private tileAtWithShore(tx: number, ty: number, shoreDist: number): WaterTile {
    const t = this.map.get(tx, ty);
    const isWater = this.map.inBounds(tx, ty) && isWaterTerrain(t);
    const isDeep = t === Terrain.DeepWater;

    if (!isWater) {
      return {
        tx,
        ty,
        isWater: false,
        isDeep: false,
        depthMeters: 0,
        surfaceZone: WaterSurfaceZone.Shore,
        underwaterBiome: UnderwaterBiome.SandySeabed,
        currentX: 0,
        currentY: 0,
        shoreDist: 0,
      };
    }

    const basinNoise = fbm(tx, ty, this.seed + 1901);
    const biomeNoise = fbm(tx, ty, this.seed + 2411);
    const ruinNoise = smoothNoise(tx / 14, ty / 14, this.seed + 3109);

    let depthMeters: number;
    if (!isDeep) {
      depthMeters = Math.max(1, Math.min(6, Math.round(1 + shoreDist * 1.1 + basinNoise * 2.2)));
    } else {
      depthMeters = Math.max(7, Math.min(48, Math.round(6 + shoreDist * 1.65 + basinNoise * 10)));
    }

    let surfaceZone: WaterSurfaceZone;
    if (shoreDist <= 1 && !isDeep) surfaceZone = WaterSurfaceZone.Shore;
    else if (!isDeep || shoreDist <= 4) surfaceZone = WaterSurfaceZone.Lagoon;
    else if (depthMeters < 26) surfaceZone = WaterSurfaceZone.OpenSea;
    else surfaceZone = WaterSurfaceZone.AbyssalSea;

    let underwaterBiome: UnderwaterBiome;
    if (depthMeters >= 28 && isDeep) {
      underwaterBiome = UnderwaterBiome.DeepTrench;
    } else if (ruinNoise > 0.75 && depthMeters >= 6 && depthMeters <= 28) {
      underwaterBiome = UnderwaterBiome.SunkenRuins;
    } else if (depthMeters >= 9 && biomeNoise > 0.56) {
      underwaterBiome = UnderwaterBiome.KelpForest;
    } else if (shoreDist <= 4 && biomeNoise > 0.42) {
      underwaterBiome = UnderwaterBiome.CoralReef;
    } else if (biomeNoise > 0.64 && depthMeters >= 5) {
      underwaterBiome = UnderwaterBiome.CoralReef;
    } else {
      underwaterBiome = UnderwaterBiome.SandySeabed;
    }

    // Smooth curling ocean currents, stronger in deep open water
    const angle = fbm(tx * 0.6, ty * 0.6, this.seed + 4219) * Math.PI * 4;
    const strength = isDeep ? 0.55 + (depthMeters / 48) * 0.45 : 0.22;

    return {
      tx,
      ty,
      isWater: true,
      isDeep,
      depthMeters,
      surfaceZone,
      underwaterBiome,
      currentX: Math.cos(angle) * strength,
      currentY: Math.sin(angle) * strength,
      shoreDist,
    };
  }

  chunksInRect(rect: WaterRect): Array<{ cx: number; cy: number }> {
    let minCx = Math.floor(rect.minTx / this.chunkTiles);
    let maxCx = Math.floor(rect.maxTx / this.chunkTiles);
    let minCy = Math.floor(rect.minTy / this.chunkTiles);
    let maxCy = Math.floor(rect.maxTy / this.chunkTiles);
    if (!this.infinite) {
      minCx = Math.max(0, minCx);
      maxCx = Math.min(Math.ceil(this.widthTiles / this.chunkTiles) - 1, maxCx);
      minCy = Math.max(0, minCy);
      maxCy = Math.min(Math.ceil(this.heightTiles / this.chunkTiles) - 1, maxCy);
    }
    const out: Array<{ cx: number; cy: number }> = [];
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        out.push({ cx, cy });
      }
    }
    return out;
  }

  getChunk(cx: number, cy: number): WaterChunkData {
    const key = `${cx},${cy}`;
    const existing = this.chunks.get(key);
    if (existing) {
      this.chunks.delete(key);
      this.chunks.set(key, existing);
      return existing;
    }
    const built = this.buildChunk(cx, cy);
    this.chunks.set(key, built);
    while (this.chunks.size > this.maxCachedChunks) {
      const oldest = this.chunks.keys().next().value;
      if (oldest === undefined) break;
      this.chunks.delete(oldest);
    }
    return built;
  }

  featuresIn(rect: WaterRect): WaterFeature[] {
    const out: WaterFeature[] = [];
    for (const { cx, cy } of this.chunksInRect(rect)) {
      for (const f of this.getChunk(cx, cy).features) {
        if (f.tx >= rect.minTx && f.tx <= rect.maxTx && f.ty >= rect.minTy && f.ty <= rect.maxTy) {
          out.push(f);
        }
      }
    }
    return out;
  }

  resourcesIn(rect: WaterRect): SeaResourceNode[] {
    const out: SeaResourceNode[] = [];
    for (const { cx, cy } of this.chunksInRect(rect)) {
      for (const r of this.getChunk(cx, cy).resources) {
        if (r.tx >= rect.minTx && r.tx <= rect.maxTx && r.ty >= rect.minTy && r.ty <= rect.maxTy) {
          out.push(r);
        }
      }
    }
    return out;
  }

  wildlifeIn(rect: WaterRect): MarineCreatureSpawn[] {
    const out: MarineCreatureSpawn[] = [];
    for (const { cx, cy } of this.chunksInRect(rect)) {
      for (const w of this.getChunk(cx, cy).wildlife) {
        if (w.tx >= rect.minTx && w.tx <= rect.maxTx && w.ty >= rect.minTy && w.ty <= rect.maxTy) {
          out.push(w);
        }
      }
    }
    return out;
  }

  /** Season tint hint for surface water aesthetics. */
  surfaceTint(season: Season): { shallow: string; deep: string; foam: string } {
    switch (season) {
      case 'winter':
        return { shallow: '#397ca8', deep: '#183f6e', foam: '#d7effb' };
      case 'autumn':
        return { shallow: '#2c75a6', deep: '#194575', foam: '#a8d5ea' };
      case 'spring':
        return { shallow: '#318fd1', deep: '#1e5291', foam: '#b6e6fb' };
      default:
        return { shallow: '#2f7fc1', deep: '#1d4e89', foam: '#9fd7f4' };
    }
  }

  private buildChunk(cx: number, cy: number): WaterChunkData {
    const T = this.tileSize;
    const S = this.chunkTiles;
    const x0 = cx * S;
    const y0 = cy * S;
    const x1 = this.infinite ? x0 + S - 1 : Math.min(this.widthTiles - 1, x0 + S - 1);
    const y1 = this.infinite ? y0 + S - 1 : Math.min(this.heightTiles - 1, y0 + S - 1);
    const shoreDistGrid = this.infinite ? this.computeChunkShoreDistances(cx, cy) : undefined;
    const shoreAtLocal = (tx: number, ty: number): number =>
      shoreDistGrid ? shoreDistGrid[(ty - y0) * S + (tx - x0)] : this.shoreDistance[ty * this.widthTiles + tx];

    const features: WaterFeature[] = [];
    const resources: SeaResourceNode[] = [];
    const wildlife: MarineCreatureSpawn[] = [];

    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const tile = this.tileAtWithShore(tx, ty, shoreAtLocal(tx, ty));
        if (!tile.isWater) continue;

        const r1 = hash2(tx, ty, this.seed + 701);
        const r2 = hash2(tx, ty, this.seed + 809);
        const px = (tx + 0.25 + r2 * 0.5) * T;
        const py = (ty + 0.25 + hash2(tx, ty, this.seed + 907) * 0.5) * T;

        // Place underwater biome features
        const kind = this.pickFeatureKind(tile, r1);
        if (kind) {
          features.push({
            id: `wf:${tx},${ty}`,
            kind,
            tx,
            ty,
            x: px,
            y: py,
            variant: Math.floor(r2 * 4),
            colorSeed: Math.floor(hash2(tx, ty, this.seed + 991) * 1000),
          });
        }

        // Place harvestable sea & underwater resources (mutually exclusive per tile)
        const resType = this.pickResourceType(tile, r1, r2);
        if (resType) {
          resources.push({
            id: `sr:${tx},${ty}:${resType}`,
            type: resType,
            tx,
            ty,
            x: (tx + 0.5) * T,
            y: (ty + 0.5) * T,
            underwaterOnly: resType !== 'sea_salt' && resType !== 'kelp',
            underwaterBiome: tile.underwaterBiome,
            quantity: resType === 'sunken_relic' || resType === 'pearl' ? 1 : 2,
          });
        }
      }
    }

    // Wildlife spawns per 8x8 sub-cell inside chunk
    const subSize = 8;
    for (let sy = y0; sy <= y1; sy += subSize) {
      for (let sx = x0; sx <= x1; sx += subSize) {
        const probeX = Math.min(x1, sx + 4);
        const probeY = Math.min(y1, sy + 4);
        const tile = this.tileAtWithShore(probeX, probeY, shoreAtLocal(probeX, probeY));
        if (!tile.isWater) continue;

        const roll = hash2(sx, sy, this.seed + 1213);
        if (roll > 0.78) continue;

        const species = this.pickSpecies(tile, roll);
        const depthLayer: MarineCreatureSpawn['depthLayer'] =
          species === 'sea_turtle'
            ? 'both'
            : species === 'crab' && tile.shoreDist <= 1
              ? 'both'
              : 'underwater';

        wildlife.push({
          id: `mw:${sx},${sy}:${species}`,
          species,
          tx: probeX,
          ty: probeY,
          x: (probeX + 0.5) * T,
          y: (probeY + 0.5) * T,
          depthLayer,
          radiusTiles: species === 'manta_ray' ? 6 : 4,
          minCount: species === 'clownfish' || species === 'blue_tang' ? 2 : 1,
          maxCount: species === 'clownfish' || species === 'blue_tang' ? 4 : 2,
        });
      }
    }

    return { cx, cy, shoreDist: shoreDistGrid, features, resources, wildlife };
  }

  private pickFeatureKind(tile: WaterTile, r: number): WaterFeatureKind | null {
    switch (tile.underwaterBiome) {
      case UnderwaterBiome.CoralReef:
        if (r < 0.08) return 'coral_branch';
        if (r < 0.14) return 'coral_brain';
        if (r < 0.19) return 'anemone';
        if (r < 0.22) return 'sea_rock';
        return null;
      case UnderwaterBiome.KelpForest:
        if (r < 0.18) return 'kelp_stalk';
        if (r < 0.23) return 'seagrass';
        if (r < 0.25) return 'sea_rock';
        return null;
      case UnderwaterBiome.SunkenRuins:
        if (r < 0.07) return 'ruin_pillar';
        if (r < 0.13) return 'seagrass';
        if (r < 0.16) return 'coral_brain';
        return null;
      case UnderwaterBiome.DeepTrench:
        if (r < 0.045) return 'thermal_vent';
        if (r < 0.10) return 'sea_rock';
        if (r < 0.13) return 'anemone';
        return null;
      case UnderwaterBiome.SandySeabed:
        if (r < 0.06) return 'seagrass';
        if (r < 0.085) return 'sea_rock';
        return null;
    }
  }

  private pickResourceType(tile: WaterTile, r1: number, r2: number): SeaResourceType | null {
    if (r1 < 0.915) return null;
    if (tile.shoreDist <= 1 && r2 < 0.48) return 'sea_salt';
    switch (tile.underwaterBiome) {
      case UnderwaterBiome.SunkenRuins:
        return r2 > 0.55 ? 'sunken_relic' : 'pearl';
      case UnderwaterBiome.DeepTrench:
        return r2 > 0.35 ? 'pearl' : 'coral_shard';
      case UnderwaterBiome.CoralReef:
        return r2 > 0.68 ? 'pearl' : 'coral_shard';
      case UnderwaterBiome.KelpForest:
        return r2 > 0.3 ? 'kelp' : 'sea_salt';
      case UnderwaterBiome.SandySeabed:
        return tile.shoreDist <= 2 ? 'sea_salt' : r2 > 0.65 ? 'pearl' : 'kelp';
    }
  }

  private pickSpecies(tile: WaterTile, roll: number): MarineSpecies {
    switch (tile.underwaterBiome) {
      case UnderwaterBiome.CoralReef:
        if (roll < 0.34) return 'clownfish';
        if (roll < 0.62) return 'blue_tang';
        return 'sea_turtle';
      case UnderwaterBiome.KelpForest:
        if (roll < 0.35) return 'sea_turtle';
        if (roll < 0.65) return 'blue_tang';
        return 'manta_ray';
      case UnderwaterBiome.DeepTrench:
        return roll < 0.55 ? 'jellyfish' : 'manta_ray';
      case UnderwaterBiome.SunkenRuins:
        return roll < 0.45 ? 'jellyfish' : roll < 0.72 ? 'crab' : 'blue_tang';
      case UnderwaterBiome.SandySeabed:
        if (tile.shoreDist <= 2 && roll < 0.45) return 'crab';
        return roll < 0.65 ? 'manta_ray' : 'sea_turtle';
    }
  }
}
