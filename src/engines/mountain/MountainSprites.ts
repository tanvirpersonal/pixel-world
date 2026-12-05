import { hash01 } from './MountainNoise';
import type { MountainSeason, VegetationKind } from './MountainTypes';

export interface PixelSprite {
  width: number;
  height: number;
  /** Base point (trunk foot) in sprite pixels. */
  anchorX: number;
  anchorY: number;
  /** RGBA, row-major. */
  data: Uint8ClampedArray;
}

type RGB = readonly [number, number, number];

const PINE: readonly RGB[] = [[22, 52, 34], [32, 74, 44], [46, 96, 54], [66, 120, 66]];
const PINE_WINTER: readonly RGB[] = [[20, 44, 42], [28, 60, 56], [42, 82, 74], [58, 102, 92]];
const SNOW_TOP: readonly RGB[] = [[170, 190, 214], [214, 228, 244], [240, 246, 252], [255, 255, 255]];
const BIRCH_LEAF: readonly RGB[] = [[84, 128, 52], [112, 156, 64], [146, 188, 80], [182, 214, 104]];
const BIRCH_AUTUMN: readonly RGB[] = [[154, 86, 30], [192, 118, 38], [224, 156, 48], [244, 196, 76]];
const BIRCH_WINTER: readonly RGB[] = [[124, 140, 156], [156, 174, 192], [194, 210, 226], [228, 238, 248]];
const BUSH: readonly RGB[] = [[34, 78, 42], [50, 102, 52], [70, 126, 62], [94, 148, 76]];
const BUSH_HIGH: readonly RGB[] = [[58, 70, 52], [78, 92, 62], [100, 114, 74], [124, 136, 90]];
const BUSH_AUTUMN: readonly RGB[] = [[116, 62, 32], [148, 84, 38], [182, 112, 48], [210, 146, 64]];
const BUSH_WINTER: readonly RGB[] = [[64, 78, 92], [88, 104, 118], [156, 176, 198], [228, 238, 248]];
const TRUNK: readonly RGB[] = [[62, 42, 30], [88, 60, 40]];
const FLOWER: readonly RGB[] = [[150, 90, 190], [236, 204, 70], [240, 240, 240], [96, 140, 230]];

class Canvas {
  readonly data: Uint8ClampedArray;
  constructor(readonly w: number, readonly h: number) {
    this.data = new Uint8ClampedArray(w * h * 4);
  }
  set(x: number, y: number, c: RGB, a = 255): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const o = (y * this.w + x) * 4;
    this.data[o] = c[0];
    this.data[o + 1] = c[1];
    this.data[o + 2] = c[2];
    this.data[o + 3] = a;
  }
  hline(x0: number, x1: number, y: number, c: RGB): void {
    for (let x = x0; x <= x1; x++) this.set(x, y, c);
  }
}

function shadow(c: Canvas, cx: number, y: number, hw: number): void {
  for (let dy = 0; dy < 2; dy++) {
    const half = dy === 0 ? hw : Math.max(1, hw - 1);
    for (let x = cx - half; x <= cx + half; x++) c.set(x, y + dy, [0, 0, 0], 56);
  }
}

function pine(size: 0 | 1 | 2, variant: number, snow: boolean, shadows: boolean, season: MountainSeason): PixelSprite {
  const tiers = [3, 4, 5][size];
  const hwMax = [3, 4, 5][size];
  const trunkH = [2, 3, 3][size];
  const step = [3, 3, 4][size];
  const th = step + 2;
  const height = (tiers - 1) * step + th + trunkH + 2;
  const width = hwMax * 2 + 3;
  const cx = hwMax + 1;
  const c = new Canvas(width, height);
  const baseY = height - 3;
  if (shadows) shadow(c, cx, baseY, hwMax);
  const trunk = size === 0 ? 0 : 1;
  for (let y = baseY - trunkH + 1; y <= baseY; y++) for (let x = cx - trunk; x <= cx; x++) c.set(x, y, x === cx - trunk ? TRUNK[1] : TRUNK[0]);
  const foliage = season === 'winter' ? PINE_WINTER : PINE;
  for (let t = 0; t < tiers; t++) {
    const y0 = t * step;
    const jitter = Math.round((hash01(variant, t, 7) - 0.5) * 1.2);
    const hw = Math.max(1, Math.round(1 + ((t + 1) * (hwMax - 1)) / tiers) + (t > 0 ? jitter : 0));
    for (let r = 0; r < th; r++) {
      const half = Math.max(0, Math.round((hw * (r + 1)) / th));
      const y = y0 + r;
      for (let x = cx - half; x <= cx + half; x++) {
        const side = x - cx;
        let tone = side < 0 ? 3 : side === 0 ? 2 : 1;
        if (r === th - 1 || Math.abs(side) === half) tone = Math.max(0, tone - 1);
        const snowy = (snow || season === 'winter') && r < 2;
        c.set(x, y, snowy ? SNOW_TOP[side <= 0 ? 3 : 2] : foliage[tone]);
      }
    }
  }
  return { width, height, anchorX: cx, anchorY: baseY + 1, data: c.data };
}

function birch(size: 0 | 1 | 2, variant: number, shadows: boolean, season: MountainSeason): PixelSprite {
  const r = [3, 4, 5][size];
  const trunkH = [4, 5, 7][size];
  const height = r * 2 + trunkH + 1;
  const width = r * 2 + 3;
  const cx = r + 1;
  const c = new Canvas(width, height);
  const baseY = height - 3;
  if (shadows) shadow(c, cx, baseY, r - 1);
  for (let y = baseY - trunkH + 1; y <= baseY; y++) {
    c.set(cx, y, (y + variant) % 3 === 0 ? [60, 58, 56] : [226, 224, 214]);
    if (size > 0) c.set(cx - 1, y, [196, 194, 186]);
  }
  const palette = season === 'autumn' ? BIRCH_AUTUMN : season === 'winter' ? BIRCH_WINTER : BIRCH_LEAF;
  const blobs: Array<[number, number, number]> = [
    [cx, r, r],
    [cx - Math.round(r * 0.6), r + 1, Math.max(2, r - 1)],
    [cx + Math.round(r * 0.6), r + 1, Math.max(2, r - 1)],
  ];
  for (const [bx, by, br] of blobs) {
    for (let y = by - br; y <= by + br; y++) {
      for (let x = bx - br; x <= bx + br; x++) {
        const d = Math.hypot(x - bx, y - by);
        if (d > br + 0.2) continue;
        const lit = (x - bx) * -0.6 + (y - by) * -0.8;
        const tone = d > br - 0.9 ? (lit > 0 ? 2 : 0) : lit > 0.4 ? 3 : lit > -0.6 ? 2 : 1;
        c.set(x, y, palette[tone]);
      }
    }
  }
  return { width, height, anchorX: cx, anchorY: baseY + 1, data: c.data };
}

function bush(size: 0 | 1 | 2, variant: number, shadows: boolean, season: MountainSeason): PixelSprite {
  const hw = [3, 4, 5][size];
  const h = [3, 4, 5][size];
  const width = hw * 2 + 3;
  const height = h + 3;
  const cx = hw + 1;
  const c = new Canvas(width, height);
  const baseY = height - 3;
  if (shadows) shadow(c, cx, baseY, hw);
  const palette =
    season === 'winter'
      ? BUSH_WINTER
      : season === 'autumn'
        ? BUSH_AUTUMN
        : variant % 5 === 0
          ? BUSH_HIGH
          : BUSH;
  for (let y = 0; y < h; y++) {
    const half = Math.round(hw * Math.sqrt(1 - Math.pow((h - 1 - y) / h, 2)));
    for (let x = cx - half; x <= cx + half; x++) {
      const lit = x - cx < 0 ? 1 : 0;
      const edge = Math.abs(x - cx) === half || y === h - 1;
      c.set(x, baseY - (h - 1) + y, palette[edge ? lit : 2 + lit]);
    }
  }
  if (season === 'spring' && variant % 2 === 0) {
    c.set(cx - 1, baseY - h + 2, [242, 184, 210]);
    c.set(cx + 1, baseY - h + 3, [246, 232, 128]);
  } else if (season !== 'winter' && variant % 4 === 0) {
    c.set(cx - 1, baseY - h + 2, [196, 48, 56]);
    c.set(cx + 1, baseY - h + 3, [196, 48, 56]);
  }
  return { width, height, anchorX: cx, anchorY: baseY + 1, data: c.data };
}

function alpine(size: 0 | 1 | 2, variant: number, season: MountainSeason): PixelSprite {
  const width = 5 + size;
  const height = 4 + size;
  const cx = Math.floor(width / 2);
  const c = new Canvas(width, height);
  const baseY = height - 1;
  const leaf: RGB = season === 'winter' ? [136, 154, 170] : season === 'autumn' ? [132, 108, 48] : [66, 112, 60];
  for (let y = baseY - 2; y <= baseY; y++) c.set(cx, y, leaf);
  c.set(cx - 1, baseY, season === 'winter' ? [102, 118, 134] : [50, 90, 50]);
  c.set(cx + 1, baseY, season === 'winter' ? [102, 118, 134] : [50, 90, 50]);
  c.set(cx - 1, baseY - 1, leaf);
  c.set(cx + 1, baseY - 1, leaf);
  const flower: RGB = season === 'winter' ? SNOW_TOP[2] : season === 'autumn' ? [216, 146, 62] : FLOWER[variant % FLOWER.length];
  c.set(cx, baseY - 3 + (size > 0 ? -1 : 0), flower);
  c.set(cx - 1, baseY - 2, flower);
  c.set(cx + 1, baseY - 2, flower);
  return { width, height, anchorX: cx, anchorY: baseY + 1, data: c.data };
}

/** Procedural pixel-art vegetation sprite, authored at 8 pixels per tile. Pure and deterministic. */
export function buildSprite(
  kind: VegetationKind,
  size: 0 | 1 | 2,
  variant: number,
  snowCovered: boolean,
  shadows: boolean,
  season: MountainSeason = 'summer',
): PixelSprite {
  switch (kind) {
    case 'pine':
      return pine(size, variant, snowCovered, shadows, season);
    case 'birch':
      return birch(size, variant, shadows, season);
    case 'bush':
      return bush(size, variant, shadows, season);
    case 'alpine_plant':
      return alpine(size, variant, season);
  }
}

/** Nearest-style integer downsample (keeps any opaque pixel) for lower-quality pixel scales. */
export function downsampleSprite(s: PixelSprite, factor: number): PixelSprite {
  if (factor <= 1) return s;
  const w = Math.max(1, Math.ceil(s.width / factor));
  const h = Math.max(1, Math.ceil(s.height / factor));
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = -1;
      let bestA = 0;
      for (let dy = 0; dy < factor; dy++) {
        for (let dx = 0; dx < factor; dx++) {
          const sx = x * factor + dx;
          const sy = y * factor + dy;
          if (sx >= s.width || sy >= s.height) continue;
          const o = (sy * s.width + sx) * 4;
          if (s.data[o + 3] > bestA) {
            bestA = s.data[o + 3];
            best = o;
          }
        }
      }
      if (best >= 0) data.set(s.data.subarray(best, best + 4), (y * w + x) * 4);
    }
  }
  return { width: w, height: h, anchorX: Math.floor(s.anchorX / factor), anchorY: Math.floor(s.anchorY / factor), data };
}
