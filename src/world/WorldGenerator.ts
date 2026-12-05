import { Terrain } from './Terrain';
import { TileMap } from './TileMap';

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

export function generateWorld(width: number, height: number, seed: number): TileMap {
  const map = new TileMap(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const e = fbm(x, y, seed);
      const moisture = fbm(x, y, seed + 100);
      const alpine = sampleAlpineElevation(x, y, seed);

      let t = Terrain.Grass;
      if (e < 0.28) t = Terrain.DeepWater;
      else if (e < 0.36) t = Terrain.Water;
      else if (e < 0.40) t = Terrain.Sand;
      else if (alpine > 0.755 && e > 0.52) t = Terrain.Peak;
      else if (alpine > 0.665 && e > 0.48) t = Terrain.Mountain;
      else if (alpine > 0.575 && e > 0.43) t = Terrain.Foothills;
      else if (moisture > 0.56) t = Terrain.Forest;
      map.set(x, y, t);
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

/** Walkable tile nearest to the map centre, searching outward in square rings. */
export function findSpawn(map: TileMap, accept: (x: number, y: number) => boolean = () => true): { x: number; y: number } {
  const cx = Math.floor(map.width / 2), cy = Math.floor(map.height / 2);
  const max = Math.max(map.width, map.height);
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
