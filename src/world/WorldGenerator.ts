import { Terrain } from './Terrain';
import { CHUNK_TILES, TileMap } from './TileMap';

/** Deterministic value in [0, 1) for a lattice point. */
export function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const top = hash2(x0, y0, seed) * (1 - sx) + hash2(x0 + 1, y0, seed) * sx;
  const bottom = hash2(x0, y0 + 1, seed) * (1 - sx) + hash2(x0 + 1, y0 + 1, seed) * sx;
  return top * (1 - sy) + bottom * sy;
}

function fbm(x: number, y: number, seed: number): number {
  return noise(x / 40, y / 40, seed) * 0.6 + noise(x / 18, y / 18, seed + 1) * 0.28 + noise(x / 7, y / 7, seed + 2) * 0.12;
}

/** Ridged noise forms sweeping alpine mountain ranges and valleys. */
function ridgeNoise(x: number, y: number, seed: number): number {
  const warpX = x + (noise(x / 24, y / 24, seed + 21) - 0.5) * 14;
  const warpY = y + (noise(x / 24, y / 24, seed + 37) - 0.5) * 14;
  const primary = 1 - Math.abs(noise(warpX / 36, warpY / 36, seed + 53) * 2 - 1);
  const secondary = 1 - Math.abs(noise(warpX / 15, warpY / 15, seed + 71) * 2 - 1);
  return primary * primary * 0.72 + secondary * secondary * 0.28;
}

export function isMountainTerrain(t: Terrain): boolean {
  return t === Terrain.Mountain || t === Terrain.Peak;
}

/** Continuous alpine elevation field used for both terrain tiers and 3D hill slope shading. */
export function sampleAlpineElevation(x: number, y: number, seed: number): number {
  return fbm(x, y, seed) * 0.58 + ridgeNoise(x, y, seed + 200) * 0.42;
}

/** Evaluates raw terrain class at any infinite integer tile coordinate (tx, ty). */
export function sampleRawTerrain(x: number, y: number, seed: number): Terrain {
  const e = fbm(x, y, seed);
  const moisture = fbm(x, y, seed + 100);
  const alpine = sampleAlpineElevation(x, y, seed);

  if (e < 0.28) return Terrain.DeepWater;
  if (e < 0.36) return Terrain.Water;
  if (e < 0.40) return Terrain.Sand;
  if (alpine > 0.755 && e > 0.52) return Terrain.Peak;
  if (alpine > 0.665 && e > 0.48) return Terrain.Mountain;
  if (alpine > 0.575 && e > 0.43) return Terrain.Foothills;
  if (moisture > 0.56) return Terrain.Forest;
  return Terrain.Grass;
}

// Reusable scratch buffer so infinite chunk generation produces zero per-chunk heap churn.
const CHUNK_APRON_SIZE = CHUNK_TILES + 2;
const apronScratch = new Uint8Array(CHUNK_APRON_SIZE * CHUNK_APRON_SIZE);

/**
 * Generates one 16x16 terrain chunk at signed chunk coordinates (cx, cy)
 * using a 1-tile apron so mountain spike smoothing matches seamlessly across borders.
 */
export function generateWorldChunk(cx: number, cy: number, seed: number, out: Uint8Array): void {
  const ox = cx * CHUNK_TILES;
  const oy = cy * CHUNK_TILES;

  for (let ay = 0; ay < CHUNK_APRON_SIZE; ay++) {
    const ty = oy + ay - 1;
    for (let ax = 0; ax < CHUNK_APRON_SIZE; ax++) {
      apronScratch[ay * CHUNK_APRON_SIZE + ax] = sampleRawTerrain(ox + ax - 1, ty, seed);
    }
  }

  for (let ly = 0; ly < CHUNK_TILES; ly++) {
    const ay = ly + 1;
    for (let lx = 0; lx < CHUNK_TILES; lx++) {
      const ax = lx + 1;
      const idx = ay * CHUNK_APRON_SIZE + ax;
      const curr = apronScratch[idx] as Terrain;
      let t = curr;
      if (isMountainTerrain(curr)) {
        let mountNeighbors = 0;
        if (isMountainTerrain(apronScratch[idx - 1])) mountNeighbors++;
        if (isMountainTerrain(apronScratch[idx + 1])) mountNeighbors++;
        if (isMountainTerrain(apronScratch[idx - CHUNK_APRON_SIZE])) mountNeighbors++;
        if (isMountainTerrain(apronScratch[idx + CHUNK_APRON_SIZE])) mountNeighbors++;
        if (mountNeighbors === 0) t = Terrain.Foothills;
        else if (curr === Terrain.Peak && mountNeighbors < 3) t = Terrain.Mountain;
      }
      out[ly * CHUNK_TILES + lx] = t;
    }
  }
}

export function createInfiniteWorld(
  seed: number,
  postProcessChunk?: (cx: number, cy: number, tiles: Uint8Array) => void,
): TileMap {
  return TileMap.createInfinite((cx, cy, out) => {
    generateWorldChunk(cx, cy, seed, out);
    postProcessChunk?.(cx, cy, out);
  }, 256);
}

export function generateWorld(width: number, height: number, seed: number): TileMap {
  const map = new TileMap(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      map.set(x, y, sampleRawTerrain(x, y, seed));
    }
  }

  // Smooth isolated 1-tile spikes and ensure alpine peaks crown true ranges.
  const copy = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) copy[y * width + x] = map.get(x, y);
  }
  const at = (x: number, y: number): Terrain =>
    x >= 0 && y >= 0 && x < width && y < height ? copy[y * width + x] : Terrain.DeepWater;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const curr = at(x, y);
      if (!isMountainTerrain(curr)) continue;
      let mountNeighbors = 0;
      if (isMountainTerrain(at(x - 1, y))) mountNeighbors++;
      if (isMountainTerrain(at(x + 1, y))) mountNeighbors++;
      if (isMountainTerrain(at(x, y - 1))) mountNeighbors++;
      if (isMountainTerrain(at(x, y + 1))) mountNeighbors++;

      if (mountNeighbors === 0) {
        map.set(x, y, Terrain.Foothills);
      } else if (curr === Terrain.Peak && mountNeighbors < 3) {
        map.set(x, y, Terrain.Mountain);
      }
    }
  }

  return map;
}

/** Walkable tile nearest to the origin (infinite) or map centre (finite), searching outward in square rings. */
export function findSpawn(map: TileMap, accept: (x: number, y: number) => boolean = () => true): { x: number; y: number } {
  const cx = map.infinite ? 0 : Math.floor(map.width / 2);
  const cy = map.infinite ? 0 : Math.floor(map.height / 2);
  const max = map.infinite ? 160 : Math.max(map.width, map.height);
  for (let r = 0; r <= max; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && map.isWalkable(cx + dx, cy + dy) && accept(cx + dx, cy + dy)) {
          return { x: cx + dx, y: cy + dy };
        }
      }
    }
  }
  throw new Error('World has no walkable tile');
}
