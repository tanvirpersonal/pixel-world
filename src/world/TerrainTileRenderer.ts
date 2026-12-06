import type { Biome, Season } from '../../pixel-trees/src/index.js';
import { CONFIG } from '../game/GameConfig';
import { getPalette, type GroundPalette, type RGB } from './GroundPalette';
import { Terrain } from './Terrain';
import type { TileMap } from './TileMap';
import { hash2, isMountainTerrain } from './WorldGenerator';

const T = CONFIG.tileSize;
/** A tile plus a one-pixel apron, so edge shading can look across tile borders. */
const GRID = T + 2;
/** How many pixels deep neighbouring forest biomes dither into each other. */
const BLEND_DEPTH = 3;
const CACHE_LIMIT = 1536;

type Surface = HTMLCanvasElement | OffscreenCanvas;
/** Biomes of the west, east, north and south neighbours when they differ from this tile (else null). */
type BlendSides = readonly [Biome | null, Biome | null, Biome | null, Biome | null];
export type BiomeAt = (tx: number, ty: number) => Biome;

function defaultSurface(width: number, height: number): Surface {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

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

function writePx(data: Uint8ClampedArray, x: number, y: number, c: RGB): void {
  const o = (y * T + x) * 4;
  data[o] = c[0];
  data[o + 1] = c[1];
  data[o + 2] = c[2];
  data[o + 3] = 255;
}

function sameColor(data: Uint8ClampedArray, x: number, y: number, c: RGB): boolean {
  const o = (y * T + x) * 4;
  return data[o] === c[0] && data[o + 1] === c[1] && data[o + 2] === c[2];
}

/**
 * Paints ground tiles. Every pixel decision is driven by WORLD pixel coordinates (never by the
 * position inside the tile), so neighbouring tiles continue each other's texture without seams or
 * repeated stamps, and edge shading reads a one-pixel apron from the neighbouring tiles.
 */
export class TerrainTileRenderer {
  private readonly cache = new Map<string, Surface>();
  /** Soil-corner flags are pure per (map, seed, corner), and every tile reads 16 of them. */
  private readonly cornerCache = new WeakMap<TileMap, Map<number, Map<number, boolean>>>();
  private readonly createSurface: (w: number, h: number) => Surface;

  constructor(createSurface: (w: number, h: number) => Surface = defaultSurface) {
    this.createSurface = createSurface;
  }

  private recall(key: string): Surface | undefined {
    const hit = this.cache.get(key);
    if (hit) {
      this.cache.delete(key);
      this.cache.set(key, hit);
    }
    return hit;
  }

  private remember(key: string, data: Uint8ClampedArray): Surface {
    const surface = this.createSurface(T, T);
    const sctx = surface.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (sctx && typeof sctx.createImageData === 'function') {
      const img = sctx.createImageData(T, T);
      img.data.set(data);
      sctx.putImageData(img, 0, 0);
    }
    if (this.cache.size >= CACHE_LIMIT) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, surface);
    return surface;
  }

  private soilCorner(map: TileMap, cx: number, cy: number, seed: number): boolean {
    let perMap = this.cornerCache.get(map);
    if (!perMap) {
      perMap = new Map();
      this.cornerCache.set(map, perMap);
    }
    // One table per seed, keyed by the corner alone. The key stays far below 2^53 for any seed;
    // folding a large random seed into the number itself used to collide neighbouring rows.
    let perSeed = perMap.get(seed);
    if (!perSeed) {
      perSeed = new Map();
      perMap.set(seed, perSeed);
    }
    const key = (cx + 524288) * 1048576 + (cy + 524288);
    const hit = perSeed.get(key);
    if (hit !== undefined) return hit;
    if (perSeed.size > 200_000) perSeed.clear();
    const value = this.computeSoilCorner(map, cx, cy, seed);
    perSeed.set(key, value);
    return value;
  }

  /** Smooth multi-tile field deciding where exposed soil patches appear at tile corner (cx, cy). */
  private computeSoilCorner(map: TileMap, cx: number, cy: number, seed: number): boolean {
    const tiles = [map.get(cx - 1, cy - 1), map.get(cx, cy - 1), map.get(cx - 1, cy), map.get(cx, cy)];

    if (tiles.some((t) => t === Terrain.Water || t === Terrain.DeepWater)) return false;

    const macro = smoothNoise(cx * 0.16, cy * 0.16, seed + 811);
    const detail = smoothNoise(cx * 0.42, cy * 0.42, seed + 823);
    const field = macro * 0.65 + detail * 0.35;

    const hasForest = tiles.some((t) => t === Terrain.Forest);
    const nearSand = tiles.some((t) => t === Terrain.Sand);
    const nearMountain = tiles.some((t) => isMountainTerrain(t) || t === Terrain.Foothills);

    if (nearSand) return field > 0.46;
    if (nearMountain) return field > 0.48;
    if (hasForest) return field > 0.50;
    return field > 0.61;
  }

  /** Neighbouring forest tiles of a different biome, whose ground colours should dither into this tile. */
  private blendSides(map: TileMap, terrain: Terrain, x: number, y: number, biome: Biome, biomeAt?: BiomeAt): BlendSides {
    if (!biomeAt || terrain !== Terrain.Forest) return [null, null, null, null];
    const side = (nx: number, ny: number): Biome | null => {
      if (map.get(nx, ny) !== Terrain.Forest) return null;
      const other = biomeAt(nx, ny);
      return other === biome ? null : other;
    };
    return [side(x - 1, y), side(x + 1, y), side(x, y - 1), side(x, y + 1)];
  }

  private buildGround(
    map: TileMap,
    terrain: Terrain,
    x: number,
    y: number,
    seed: number,
    season: Season,
    biome: Biome,
    sides: BlendSides,
  ): Uint8ClampedArray {
    const data = new Uint8ClampedArray(T * T * 4);
    const isForest = terrain === Terrain.Forest;
    const own = getPalette(terrain, season, biome);
    const palettes = new Map<Biome, GroundPalette>([[biome, own]]);
    const paletteOf = (b: Biome): GroundPalette => {
      let p = palettes.get(b);
      if (!p) {
        p = getPalette(terrain, season, b);
        palettes.set(b, p);
      }
      return p;
    };

    // 1. Soil corners of the 3x3 tile neighbourhood (4x4 corners), shared with every neighbour.
    const corners = new Uint8Array(16);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) corners[j * 4 + i] = this.soilCorner(map, x - 1 + i, y - 1 + j, seed) ? 1 : 0;
    }

    // 2. Turf-versus-soil mask including the one-pixel apron around the tile.
    const soil = new Uint8Array(GRID * GRID);
    const baseX = x * T;
    const baseY = y * T;
    for (let gy = 0; gy < GRID; gy++) {
      const ly = gy - 1;
      const toy = ly < 0 ? -1 : ly >= T ? 1 : 0;
      const tly = ly - toy * T;
      const fy = (tly + 0.5) / T;
      for (let gx = 0; gx < GRID; gx++) {
        const lx = gx - 1;
        const tox = lx < 0 ? -1 : lx >= T ? 1 : 0;
        const tlx = lx - tox * T;
        const fx = (tlx + 0.5) / T;
        const i = tox + 1;
        const j = toy + 1;
        const nw = corners[j * 4 + i];
        const ne = corners[j * 4 + i + 1];
        const sw = corners[(j + 1) * 4 + i];
        const se = corners[(j + 1) * 4 + i + 1];
        const sum = nw + ne + sw + se;
        let v = 0;
        if (sum === 4) {
          v = 1;
        } else if (sum > 0) {
          const wx = baseX + lx;
          const wy = baseY + ly;
          const cornerVal = nw * (1 - fx) * (1 - fy) + ne * fx * (1 - fy) + sw * (1 - fx) * fy + se * fx * fy;
          const jitter = (hash2(wx, wy, seed + 4001) - 0.5) * 0.24;
          const bayer = (((wx + wy * 2) & 3) - 1.5) * 0.04;
          v = cornerVal + jitter + bayer > 0.46 ? 1 : 0;
        }
        soil[gy * GRID + gx] = v;
      }
    }
    const soilAt = (lx: number, ly: number): boolean => soil[(ly + 1) * GRID + lx + 1] === 1;

    // Per 4x4-pixel block patchiness value, sampled from world space so it continues across tiles.
    const biasGrid = new Float32Array(16);
    for (let by = 0; by < 4; by++) {
      for (let bx = 0; bx < 4; bx++) {
        biasGrid[by * 4 + bx] = (smoothNoise((baseX + bx * 4 + 2) / 24, (baseY + by * 4 + 2) / 24, seed + 907) - 0.5) * 0.16;
      }
    }

    // 3. Paint soil clods and layered turf; forest biomes dither into their neighbours near tile edges.
    const pals: GroundPalette[] = new Array(T * T);
    for (let ly = 0; ly < T; ly++) {
      for (let lx = 0; lx < T; lx++) {
        const wx = baseX + lx;
        const wy = baseY + ly;
        let p = own;
        const dx = Math.min(lx, T - 1 - lx);
        const dy = Math.min(ly, T - 1 - ly);
        if (dx < BLEND_DEPTH) {
          const nb = lx < T / 2 ? sides[0] : sides[1];
          if (nb && hash2(wx, wy, seed + 77) < (BLEND_DEPTH - dx) * 0.17) p = paletteOf(nb);
        }
        if (p === own && dy < BLEND_DEPTH) {
          const nb = ly < T / 2 ? sides[2] : sides[3];
          if (nb && hash2(wx, wy, seed + 79) < (BLEND_DEPTH - dy) * 0.17) p = paletteOf(nb);
        }
        pals[ly * T + lx] = p;

        const r = hash2(wx, wy, seed + 17);
        const clod = hash2(wx >> 1, wy >> 1, seed + 53);
        // Slow, world-wide patchiness so large meadows never look uniformly stamped.
        const bias = biasGrid[(ly >> 2) * 4 + (lx >> 2)];

        if (soilAt(lx, ly)) {
          if (clod > 0.72 && r > 0.45) writePx(data, lx, ly, p.soilLit);
          else if (clod < 0.24 || r < 0.14) writePx(data, lx, ly, p.soilDark);
          else if (r < 0.48) writePx(data, lx, ly, p.soilMid);
          else writePx(data, lx, ly, p.soilBase);
        } else if (clod > 0.74 - bias && r > 0.52) {
          writePx(data, lx, ly, p.turfLit);
        } else if (clod < 0.25 && r < 0.42) {
          writePx(data, lx, ly, p.turfShadow);
        } else if (r < 0.38 - bias) {
          writePx(data, lx, ly, p.turfMid);
        } else {
          writePx(data, lx, ly, p.turfBase);
        }
      }
    }

    // 4. Crisp borders where turf meets soil. Neighbours come from the apron, so lines cross tile edges.
    for (let ly = 0; ly < T; ly++) {
      for (let lx = 0; lx < T; lx++) {
        const p = pals[ly * T + lx];
        const wx = baseX + lx;
        const wy = baseY + ly;
        if (!soilAt(lx, ly)) {
          if (soilAt(lx, ly + 1)) writePx(data, lx, ly, p.turfRim);
          else if (soilAt(lx + 1, ly) && hash2(wx, wy, seed + 71) > 0.35) writePx(data, lx, ly, p.turfShadow);
        } else if (!soilAt(lx, ly - 1)) {
          writePx(data, lx, ly, p.soilDark);
        } else if (!soilAt(lx - 1, ly)) {
          writePx(data, lx, ly, p.soilMid);
        } else if (!soilAt(lx, ly + 1) && hash2(wx, wy, seed + 89) > 0.3) {
          writePx(data, lx, ly, p.soilLit);
        }
      }
    }

    // 5. Sparse pebbles, litter and grass tufts: at most one per 4x4 world cell, so they never clump.
    const accentChance = isForest ? 0.25 : 0.19;
    const cellX = baseX >> 2;
    const cellY = baseY >> 2;
    for (let cy = 0; cy < 4; cy++) {
      for (let cx = 0; cx < 4; cx++) {
        const wcx = cellX + cx;
        const wcy = cellY + cy;

        const pv = hash2(wcx, wcy, seed + 901);
        if (pv < 0.13) {
          const pos = Math.floor((pv / 0.13) * 16);
          const lx = cx * 4 + (pos & 3);
          const ly = cy * 4 + (pos >> 2);
          if (lx + 1 < T && soilAt(lx, ly) && soilAt(lx + 1, ly)) {
            const p = pals[ly * T + lx];
            writePx(data, lx, ly, p.pebbleLit);
            writePx(data, lx + 1, ly, p.pebbleDark);
            if (ly + 1 < T && soilAt(lx, ly + 1)) writePx(data, lx, ly + 1, p.soilDark);
            continue;
          }
        }

        const av = hash2(wcx, wcy, seed + 941);
        if (av >= accentChance) continue;
        const pos = Math.floor((av / accentChance) * 16);
        const lx = cx * 4 + (pos & 3);
        const ly = cy * 4 + (pos >> 2);
        const p = pals[ly * T + lx];
        const pick = hash2(wcx, wcy, seed + 943);
        if (soilAt(lx, ly)) {
          // Pine needles, fallen leaves or tiny twig specks in the soil.
          if (isForest || season === 'autumn' || season === 'winter') {
            writePx(data, lx, ly, pick < 0.5 ? p.accentA : p.accentB);
            if (isForest && lx + 1 < T && soilAt(lx + 1, ly) && pick > 0.75) writePx(data, lx + 1, ly, p.soilDark);
          }
        } else if (!sameColor(data, lx, ly, p.turfRim)) {
          // Vertical two-pixel grass blade or wildflower speck.
          writePx(data, lx, ly, pick > 0.78 ? p.accentA : p.turfLit);
          if (ly + 1 < T && !soilAt(lx, ly + 1)) writePx(data, lx, ly + 1, p.turfShadow);
        }
      }
    }

    return data;
  }

  private buildSand(x: number, y: number, seed: number, season: Season, wetMask: number): Uint8ClampedArray {
    const data = new Uint8ClampedArray(T * T * 4);
    const winter = season === 'winter';
    const sandLit: RGB = winter ? [214, 206, 178] : [234, 214, 152];
    const sandBase: RGB = winter ? [190, 182, 154] : [218, 196, 129];
    const sandMid: RGB = winter ? [168, 158, 130] : [196, 172, 108];
    const sandDark: RGB = winter ? [148, 138, 114] : [174, 150, 90];
    const wetSand: RGB = winter ? [136, 128, 108] : [156, 132, 82];
    const wetDark: RGB = winter ? [110, 104, 88] : [126, 104, 64];
    const shell: RGB = [242, 236, 224];

    const wetN = (wetMask & 1) !== 0;
    const wetS = (wetMask & 2) !== 0;
    const wetW = (wetMask & 4) !== 0;
    const wetE = (wetMask & 8) !== 0;
    const wetNW = (wetMask & 16) !== 0;
    const wetNE = (wetMask & 32) !== 0;
    const wetSW = (wetMask & 64) !== 0;
    const wetSE = (wetMask & 128) !== 0;
    const baseX = x * T;
    const baseY = y * T;

    for (let ly = 0; ly < T; ly++) {
      for (let lx = 0; lx < T; lx++) {
        const wx = baseX + lx;
        const wy = baseY + ly;
        const r = hash2(wx, wy, seed + 401);
        const ripple = ((((wx + Math.floor(wy * 1.5)) % 7) + 7) % 7) === 0;
        let distWet = Math.min(
          wetN ? ly : 99,
          wetS ? T - 1 - ly : 99,
          wetW ? lx : 99,
          wetE ? T - 1 - lx : 99,
        );
        // Water touching only at a diagonal rounds the shoreline off at that corner.
        if (wetNW) distWet = Math.min(distWet, Math.hypot(lx, ly));
        if (wetNE) distWet = Math.min(distWet, Math.hypot(T - 1 - lx, ly));
        if (wetSW) distWet = Math.min(distWet, Math.hypot(lx, T - 1 - ly));
        if (wetSE) distWet = Math.min(distWet, Math.hypot(T - 1 - lx, T - 1 - ly));

        if (distWet < 2 || (distWet < 4 && r > 0.45)) {
          writePx(data, lx, ly, distWet < 1 ? wetDark : wetSand);
        } else if (hash2(wx, wy, seed + 612) > 0.9974) {
          writePx(data, lx, ly, shell);
        } else if (ripple || r > 0.78) {
          writePx(data, lx, ly, sandLit);
        } else if (r < 0.10) {
          writePx(data, lx, ly, sandDark);
        } else if (r < 0.28) {
          writePx(data, lx, ly, sandMid);
        } else {
          writePx(data, lx, ly, sandBase);
        }
      }
    }
    return data;
  }

  drawTile(
    ctx: CanvasRenderingContext2D,
    map: TileMap,
    x: number,
    y: number,
    seed: number,
    time: number,
    season: Season,
    biome: Biome,
    biomeAt?: BiomeAt,
  ): void {
    const t = map.get(x, y);
    const px = x * T;
    const py = y * T;

    if (t === Terrain.Water || t === Terrain.DeepWater) {
      ctx.fillStyle = t === Terrain.DeepWater ? '#1d4e89' : '#2f7fc1';
      ctx.fillRect(px, py, T + 0.5, T + 0.5);
      const a = Math.floor(hash2(x, y, 7) * 10);
      const b = Math.floor(hash2(x, y, 8) * 10);
      const drift = Math.floor((time * 4 + a) % 10);
      ctx.fillStyle = t === Terrain.DeepWater ? '#2a62a3' : '#6bb2e0';
      ctx.fillRect(px + drift, py + 2 + b, 5, 1);

      if (t === Terrain.Water) {
        // Crisp shallow-water shoreline foam along land edges
        ctx.fillStyle = '#9fd7f4';
        const isLand = (nx: number, ny: number) => {
          const nt = map.get(nx, ny);
          return nt !== Terrain.Water && nt !== Terrain.DeepWater;
        };
        if (isLand(x, y - 1)) ctx.fillRect(px, py, T, 1);
        if (isLand(x, y + 1)) ctx.fillRect(px, py + T - 1, T, 1);
        if (isLand(x - 1, y)) ctx.fillRect(px, py, 1, T);
        if (isLand(x + 1, y)) ctx.fillRect(px + T - 1, py, 1, T);
      }
      return;
    }

    if (t === Terrain.Sand) {
      const isWater = (nx: number, ny: number) => {
        const nt = map.get(nx, ny);
        return nt === Terrain.Water || nt === Terrain.DeepWater;
      };
      const n = isWater(x, y - 1);
      const s = isWater(x, y + 1);
      const w = isWater(x - 1, y);
      const e = isWater(x + 1, y);
      const wetMask =
        (n ? 1 : 0) | (s ? 2 : 0) | (w ? 4 : 0) | (e ? 8 : 0) |
        (!n && !w && isWater(x - 1, y - 1) ? 16 : 0) |
        (!n && !e && isWater(x + 1, y - 1) ? 32 : 0) |
        (!s && !w && isWater(x - 1, y + 1) ? 64 : 0) |
        (!s && !e && isWater(x + 1, y + 1) ? 128 : 0);
      const key = `s|${seed}|${season}|${x},${y}|${wetMask}`;
      const sprite = this.recall(key) ?? this.remember(key, this.buildSand(x, y, seed, season, wetMask));
      ctx.drawImage(sprite as CanvasImageSource, px, py);
      return;
    }

    // Grass and forest floor: seamless world-space exposed soil & biome humus
    const sides = this.blendSides(map, t, x, y, biome, biomeAt);
    const blendKey = sides.map((b) => b ?? '-').join('.');
    const key = `g|${seed}|${t}|${season}|${t === Terrain.Forest ? biome : 'base'}|${x},${y}|${blendKey}`;
    const sprite = this.recall(key) ?? this.remember(key, this.buildGround(map, t, x, y, seed, season, biome, sides));
    ctx.drawImage(sprite as CanvasImageSource, px, py);
  }
}
