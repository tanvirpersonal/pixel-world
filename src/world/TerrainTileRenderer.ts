import type { Biome, Season } from '../../pixel-trees/src/index.js';
import { CONFIG } from '../game/GameConfig';
import { Terrain } from './Terrain';
import type { TileMap } from './TileMap';
import { hash2, isMountainTerrain } from './WorldGenerator';

const T = CONFIG.tileSize;

type RGB = readonly [number, number, number];
type Surface = HTMLCanvasElement | OffscreenCanvas;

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

interface GroundPalette {
  turfLit: RGB;
  turfBase: RGB;
  turfMid: RGB;
  turfShadow: RGB;
  turfRim: RGB;
  soilLit: RGB;
  soilBase: RGB;
  soilMid: RGB;
  soilDark: RGB;
  pebbleLit: RGB;
  pebbleDark: RGB;
  accentA: RGB;
  accentB: RGB;
}

function getPalette(terrain: Terrain, season: Season, biome: Biome): GroundPalette {
  const isForest = terrain === Terrain.Forest;

  if (season === 'winter') {
    if (isForest) {
      return {
        turfLit: [194, 210, 218],
        turfBase: [160, 179, 190],
        turfMid: [132, 152, 166],
        turfShadow: [102, 122, 138],
        turfRim: [78, 94, 108],
        soilLit: [128, 114, 104],
        soilBase: [101, 88, 79],
        soilMid: [79, 68, 61],
        soilDark: [56, 48, 43],
        pebbleLit: [176, 184, 190],
        pebbleDark: [108, 116, 124],
        accentA: [232, 240, 246],
        accentB: [136, 156, 172],
      };
    }
    return {
      turfLit: [224, 234, 240],
      turfBase: [198, 213, 222],
      turfMid: [168, 188, 200],
      turfShadow: [136, 158, 173],
      turfRim: [98, 118, 134],
      soilLit: [138, 122, 110],
      soilBase: [110, 95, 84],
      soilMid: [86, 73, 64],
      soilDark: [62, 52, 46],
      pebbleLit: [182, 188, 194],
      pebbleDark: [114, 122, 130],
      accentA: [244, 248, 252],
      accentB: [152, 172, 186],
    };
  }

  if (season === 'autumn') {
    if (isForest) {
      return {
        turfLit: [114, 134, 62],
        turfBase: [86, 108, 48],
        turfMid: [68, 88, 38],
        turfShadow: [50, 68, 28],
        turfRim: [38, 50, 21],
        soilLit: [148, 102, 62],
        soilBase: [116, 77, 46],
        soilMid: [89, 57, 34],
        soilDark: [61, 38, 23],
        pebbleLit: [168, 152, 134],
        pebbleDark: [108, 94, 80],
        accentA: [216, 122, 46],
        accentB: [232, 176, 62],
      };
    }
    return {
      turfLit: [142, 168, 78],
      turfBase: [110, 142, 64],
      turfMid: [88, 118, 50],
      turfShadow: [68, 94, 38],
      turfRim: [48, 68, 28],
      soilLit: [164, 116, 74],
      soilBase: [132, 90, 56],
      soilMid: [104, 69, 42],
      soilDark: [72, 47, 29],
      pebbleLit: [176, 164, 146],
      pebbleDark: [116, 104, 90],
      accentA: [222, 142, 54],
      accentB: [236, 192, 82],
    };
  }

  // Spring & Summer lush natural soil and turf palettes
  if (isForest) {
    if (biome === 'conifer') {
      return {
        turfLit: [78, 134, 58],
        turfBase: [58, 110, 46],
        turfMid: [44, 88, 36],
        turfShadow: [32, 68, 27],
        turfRim: [24, 48, 20],
        soilLit: [132, 90, 56],
        soilBase: [104, 68, 41],
        soilMid: [80, 51, 30],
        soilDark: [56, 35, 21],
        pebbleLit: [158, 146, 132],
        pebbleDark: [102, 92, 82],
        accentA: [148, 102, 58],
        accentB: [96, 124, 54],
      };
    }
    if (biome === 'autumnwood') {
      return {
        turfLit: [108, 138, 60],
        turfBase: [82, 112, 46],
        turfMid: [64, 90, 36],
        turfShadow: [46, 68, 26],
        turfRim: [34, 50, 20],
        soilLit: [146, 99, 60],
        soilBase: [114, 74, 44],
        soilMid: [88, 55, 32],
        soilDark: [60, 37, 22],
        pebbleLit: [164, 152, 134],
        pebbleDark: [106, 94, 82],
        accentA: [212, 116, 42],
        accentB: [232, 174, 58],
      };
    }
    if (biome === 'riverside' || biome === 'tropical') {
      return {
        turfLit: [84, 154, 68],
        turfBase: [60, 126, 52],
        turfMid: [45, 102, 41],
        turfShadow: [33, 78, 31],
        turfRim: [23, 56, 22],
        soilLit: [118, 86, 58],
        soilBase: [90, 64, 43],
        soilMid: [68, 48, 32],
        soilDark: [46, 32, 22],
        pebbleLit: [146, 144, 132],
        pebbleDark: [94, 92, 82],
        accentA: [72, 168, 76],
        accentB: [134, 188, 82],
      };
    }
    return {
      turfLit: [92, 148, 62],
      turfBase: [66, 122, 50],
      turfMid: [50, 98, 40],
      turfShadow: [36, 76, 30],
      turfRim: [26, 54, 22],
      soilLit: [138, 96, 60],
      soilBase: [108, 73, 44],
      soilMid: [84, 55, 33],
      soilDark: [58, 37, 22],
      pebbleLit: [162, 150, 136],
      pebbleDark: [106, 96, 86],
      accentA: biome === 'blossom' && season === 'spring' ? [242, 182, 200] : [132, 178, 74],
      accentB: biome === 'blossom' && season === 'spring' ? [224, 142, 168] : [172, 126, 76],
    };
  }

  // Meadow grass & warm earthy soil
  return {
    turfLit: season === 'spring' ? [126, 198, 84] : [118, 188, 78],
    turfBase: [92, 163, 66],
    turfMid: [76, 142, 54],
    turfShadow: [60, 118, 44],
    turfRim: [42, 88, 32],
    soilLit: [172, 126, 82],
    soilBase: [140, 99, 63],
    soilMid: [112, 77, 48],
    soilDark: [78, 52, 32],
    pebbleLit: [184, 172, 154],
    pebbleDark: [122, 110, 96],
    accentA: season === 'spring' ? [246, 232, 126] : [240, 240, 222],
    accentB: season === 'spring' ? [146, 198, 246] : [234, 202, 92],
  };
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

export class TerrainTileRenderer {
  private readonly cache = new Map<string, Surface>();
  private readonly createSurface: (w: number, h: number) => Surface;

  constructor(createSurface: (w: number, h: number) => Surface = defaultSurface) {
    this.createSurface = createSurface;
  }

  /** Smooth multi-tile field deciding where exposed soil patches appear at tile corner (cx, cy). */
  private soilCorner(map: TileMap, cx: number, cy: number, seed: number): boolean {
    const t0 = map.get(cx - 1, cy - 1);
    const t1 = map.get(cx, cy - 1);
    const t2 = map.get(cx - 1, cy);
    const t3 = map.get(cx, cy);
    const tiles = [t0, t1, t2, t3];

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

  private getSoilTileSprite(
    terrain: Terrain,
    season: Season,
    biome: Biome,
    soilMask: number,
    variant: number,
  ): Surface {
    const key = `${terrain}|${season}|${terrain === Terrain.Forest ? biome : 'base'}|${soilMask}|${variant}`;
    const cached = this.cache.get(key);
    if (cached) {
      this.cache.delete(key);
      this.cache.set(key, cached);
      return cached;
    }

    const p = getPalette(terrain, season, biome);
    const data = new Uint8ClampedArray(T * T * 4);
    const nw = soilMask & 1 ? 1 : 0;
    const ne = soilMask & 2 ? 1 : 0;
    const sw = soilMask & 4 ? 1 : 0;
    const se = soilMask & 8 ? 1 : 0;

    const isSoil = new Uint8Array(T * T);
    const seedSalt = variant * 131 + soilMask * 19 + (terrain === Terrain.Forest ? 500 : 100);

    // 1. Determine crisp pixel-level turf vs exposed soil mask using bilinear corner blend + organic dither
    for (let y = 0; y < T; y++) {
      const fy = (y + 0.5) / T;
      for (let x = 0; x < T; x++) {
        const fx = (x + 0.5) / T;
        const cornerVal =
          nw * (1 - fx) * (1 - fy) +
          ne * fx * (1 - fy) +
          sw * (1 - fx) * fy +
          se * fx * fy;
        const jitter = (hash2(x, y, seedSalt) - 0.5) * 0.24;
        const bayer = (((x + y * 2) & 3) - 1.5) * 0.04;
        const idx = y * T + x;
        if (soilMask === 15) {
          isSoil[idx] = 1;
        } else if (soilMask === 0) {
          isSoil[idx] = 0;
        } else {
          isSoil[idx] = cornerVal + jitter + bayer > 0.46 ? 1 : 0;
        }
      }
    }

    // 2. Paint textured soil clods & multi-tone grassy turf
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const idx = y * T + x;
        const r = hash2(x, y, seedSalt + 17);
        const clod = hash2(Math.floor(x / 2), Math.floor(y / 2), seedSalt + 53);

        if (isSoil[idx]) {
          // Multi-tone loamy soil with structured clods & recessed crevices
          if (clod > 0.72 && r > 0.45) {
            writePx(data, x, y, p.soilLit);
          } else if (clod < 0.24 || r < 0.14) {
            writePx(data, x, y, p.soilDark);
          } else if (r < 0.48) {
            writePx(data, x, y, p.soilMid);
          } else {
            writePx(data, x, y, p.soilBase);
          }
        } else {
          // Layered pixel turf with natural clumping
          if (clod > 0.74 && r > 0.52) {
            writePx(data, x, y, p.turfLit);
          } else if (clod < 0.25 && r < 0.42) {
            writePx(data, x, y, p.turfShadow);
          } else if (r < 0.38) {
            writePx(data, x, y, p.turfMid);
          } else {
            writePx(data, x, y, p.turfBase);
          }
        }
      }
    }

    // 3. Crisp pixel-art borders where turf meets exposed soil (grass lip shadow + sunlit soil rim)
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const idx = y * T + x;
        if (!isSoil[idx]) {
          // Turf pixel right above or left of soil casts a dark grass-root lip
          const belowSoil = y < T - 1 && isSoil[(y + 1) * T + x];
          const rightSoil = x < T - 1 && isSoil[y * T + x + 1];
          if (belowSoil) writePx(data, x, y, p.turfRim);
          else if (rightSoil && hash2(x, y, seedSalt + 71) > 0.35) writePx(data, x, y, p.turfShadow);
        } else {
          // Soil directly beneath turf gets recessed shadow; soil above turf gets warm rim
          const aboveTurf = y > 0 && !isSoil[(y - 1) * T + x];
          const leftTurf = x > 0 && !isSoil[y * T + x - 1];
          const belowTurf = y < T - 1 && !isSoil[(y + 1) * T + x];
          if (aboveTurf) writePx(data, x, y, p.soilDark);
          else if (leftTurf) writePx(data, x, y, p.soilMid);
          else if (belowTurf && hash2(x, y, seedSalt + 89) > 0.3) writePx(data, x, y, p.soilLit);
        }
      }
    }

    // 4. Add tiny shaded pebbles, root twigs, leaf litter, and grass tufts
    const pebbleCount = soilMask > 0 ? 2 : 1;
    for (let i = 0; i < pebbleCount; i++) {
      const px = 1 + Math.floor(hash2(variant, i, 901 + soilMask) * (T - 4));
      const py = 1 + Math.floor(hash2(variant, i, 902 + soilMask) * (T - 3));
      if (isSoil[py * T + px] && isSoil[py * T + px + 1]) {
        writePx(data, px, py, p.pebbleLit);
        writePx(data, px + 1, py, p.pebbleDark);
        if (py + 1 < T && isSoil[(py + 1) * T + px]) writePx(data, px, py + 1, p.soilDark);
      }
    }

    // Grass tuft blades & forest litter / meadow clover accents
    const accentCount = terrain === Terrain.Forest ? 4 : 3;
    for (let i = 0; i < accentCount; i++) {
      const ax = 1 + Math.floor(hash2(variant, i, 941 + soilMask) * (T - 3));
      const ay = 1 + Math.floor(hash2(variant, i, 942 + soilMask) * (T - 3));
      const idx = ay * T + ax;
      if (isSoil[idx]) {
        // Pine needles, fallen leaves, or tiny twig specks in soil
        if (terrain === Terrain.Forest || season === 'autumn' || season === 'winter') {
          writePx(data, ax, ay, i % 2 === 0 ? p.accentA : p.accentB);
          if (terrain === Terrain.Forest && ax + 1 < T && hash2(ax, ay, 77) > 0.5) {
            writePx(data, ax + 1, ay, p.soilDark);
          }
        }
      } else if (!sameColor(data, ax, ay, p.turfRim)) {
        // Vertical 2px grass blade or wildflower speck
        writePx(data, ax, ay, i === 0 && hash2(variant, soilMask, 333) > 0.45 ? p.accentA : p.turfLit);
        if (ay + 1 < T && !isSoil[(ay + 1) * T + ax]) {
          writePx(data, ax, ay + 1, p.turfShadow);
        }
      }
    }

    const surface = this.createSurface(T, T);
    const sctx = surface.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (sctx && typeof sctx.createImageData === 'function') {
      const img = sctx.createImageData(T, T);
      img.data.set(data);
      sctx.putImageData(img, 0, 0);
    }
    if (this.cache.size >= 512) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, surface);
    return surface;
  }

  private getSandTileSprite(season: Season, wetMask: number, variant: number): Surface {
    const key = `sand|${season}|${wetMask}|${variant}`;
    const cached = this.cache.get(key);
    if (cached) {
      this.cache.delete(key);
      this.cache.set(key, cached);
      return cached;
    }

    const data = new Uint8ClampedArray(T * T * 4);
    const sandLit: RGB = season === 'winter' ? [214, 206, 178] : [234, 214, 152];
    const sandBase: RGB = season === 'winter' ? [190, 182, 154] : [218, 196, 129];
    const sandMid: RGB = season === 'winter' ? [168, 158, 130] : [196, 172, 108];
    const sandDark: RGB = season === 'winter' ? [148, 138, 114] : [174, 150, 90];
    const wetSand: RGB = season === 'winter' ? [136, 128, 108] : [156, 132, 82];
    const wetDark: RGB = season === 'winter' ? [110, 104, 88] : [126, 104, 64];

    const wetN = (wetMask & 1) !== 0;
    const wetS = (wetMask & 2) !== 0;
    const wetW = (wetMask & 4) !== 0;
    const wetE = (wetMask & 8) !== 0;

    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const r = hash2(x, y, variant * 97 + 401);
        const ripple = ((x + Math.floor(y * 1.5) + variant * 3) % 7) === 0;
        const distWet = Math.min(
          wetN ? y : 99,
          wetS ? T - 1 - y : 99,
          wetW ? x : 99,
          wetE ? T - 1 - x : 99,
        );
        if (distWet < 2 || (distWet < 4 && r > 0.45)) {
          writePx(data, x, y, distWet === 0 ? wetDark : wetSand);
        } else if (ripple || r > 0.78) {
          writePx(data, x, y, sandLit);
        } else if (r < 0.10) {
          writePx(data, x, y, sandDark);
        } else if (r < 0.28) {
          writePx(data, x, y, sandMid);
        } else {
          writePx(data, x, y, sandBase);
        }
      }
    }

    // Occasional tiny beach pebble or shell
    if (hash2(variant, wetMask, 612) > 0.35) {
      const px = 2 + Math.floor(hash2(variant, 1, 615) * (T - 5));
      const py = 2 + Math.floor(hash2(variant, 2, 616) * (T - 4));
      writePx(data, px, py, [242, 236, 224]);
      writePx(data, px + 1, py, sandMid);
    }

    const surface = this.createSurface(T, T);
    const sctx = surface.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (sctx && typeof sctx.createImageData === 'function') {
      const img = sctx.createImageData(T, T);
      img.data.set(data);
      sctx.putImageData(img, 0, 0);
    }
    if (this.cache.size >= 512) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, surface);
    return surface;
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
      const wetMask =
        (isWater(x, y - 1) ? 1 : 0) |
        (isWater(x, y + 1) ? 2 : 0) |
        (isWater(x - 1, y) ? 4 : 0) |
        (isWater(x + 1, y) ? 8 : 0);
      const variant = Math.floor(hash2(x, y, seed + 313) * 4);
      const sprite = this.getSandTileSprite(season, wetMask, variant);
      ctx.drawImage(sprite, px, py);
      return;
    }

    // Grass and Forest floor: seamless marching-squares exposed soil & biome humus
    const nw = this.soilCorner(map, x, y, seed) ? 1 : 0;
    const ne = this.soilCorner(map, x + 1, y, seed) ? 2 : 0;
    const sw = this.soilCorner(map, x, y + 1, seed) ? 4 : 0;
    const se = this.soilCorner(map, x + 1, y + 1, seed) ? 8 : 0;
    const soilMask = nw | ne | sw | se;
    const variant = Math.floor(hash2(x, y, seed + 211) * 4);
    const sprite = this.getSoilTileSprite(t, season, biome, soilMask, variant);
    ctx.drawImage(sprite, px, py);
  }
}
