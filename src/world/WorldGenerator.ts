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

export function generateWorld(width: number, height: number, seed: number): TileMap {
  const map = new TileMap(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const e = fbm(x, y, seed);
      const moisture = fbm(x, y, seed + 100);
      let t = Terrain.Grass;
      if (e < 0.28) t = Terrain.DeepWater;
      else if (e < 0.36) t = Terrain.Water;
      else if (e < 0.40) t = Terrain.Sand;
      else if (e > 0.72) t = Terrain.Mountain;
      else if (moisture > 0.58) t = Terrain.Forest;
      map.set(x, y, t);
    }
  }
  return map;
}

/** Walkable tile nearest to the map centre, searching outward in square rings. */
export function findSpawn(map: TileMap): { x: number; y: number } {
  const cx = Math.floor(map.width / 2), cy = Math.floor(map.height / 2);
  const max = Math.max(map.width, map.height);
  for (let r = 0; r <= max; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && map.isWalkable(cx + dx, cy + dy)) {
          return { x: cx + dx, y: cy + dy };
        }
      }
    }
  }
  throw new Error('World has no walkable tile');
}
