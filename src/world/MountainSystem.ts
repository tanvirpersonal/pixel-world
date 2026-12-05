import { CONFIG } from '../game/GameConfig';
import type { Season } from '../../pixel-trees/src/index.js';
import { Terrain } from './Terrain';
import type { TileMap } from './TileMap';
import { hash2, isMountainTerrain, sampleAlpineElevation } from './WorldGenerator';

const T = CONFIG.tileSize;

export type MountainKind = 'peak' | 'massif';

export interface MountainSprite {
  image: HTMLCanvasElement | OffscreenCanvas;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
}

export interface MountainEntity {
  y: number;
  draw: () => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface TriFacet {
  a: Vec3;
  b: Vec3;
  c: Vec3;
  isRidgeEdge?: boolean;
}

const SNOW_PALETTE = {
  outline: [34, 36, 49] as const,
  snowLit: [245, 239, 233] as const,
  snowMid: [224, 222, 224] as const,
  snowShadow: [86, 134, 159] as const,
  rockLit: [164, 127, 102] as const,
  rockWarm: [128, 97, 81] as const,
  rockMid: [73, 118, 143] as const,
  rockDark: [51, 53, 70] as const,
  rockDeep: [36, 37, 51] as const,
};

const ALPINE_PALETTE = {
  outline: [36, 42, 49] as const,
  rockLit: [224, 228, 214] as const,
  rockWarm: [190, 196, 180] as const,
  rockMid: [134, 142, 134] as const,
  rockShadow: [75, 92, 98] as const,
  rockDeep: [45, 55, 65] as const,
  grassLit: [136, 200, 74] as const,
  grassMid: [82, 138, 56] as const,
  grassDark: [48, 90, 44] as const,
  snowLit: [244, 242, 238] as const,
  snowShadow: [108, 146, 170] as const,
};

function defaultSurface(width: number, height: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross3(u: Vec3, v: Vec3): Vec3 {
  return {
    x: u.y * v.z - u.z * v.y,
    y: u.z * v.x - u.x * v.z,
    z: u.x * v.y - u.y * v.x,
  };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

const SUN_DIR = normalize3({ x: -0.68, y: -0.42, z: 0.60 });

/** Project 3D mountain coordinates (x, y_depth, z_height) into sprite pixel space. */
function project(v: Vec3): { x: number; y: number } {
  return {
    x: v.x,
    y: v.y * 0.42 - v.z,
  };
}

/**
 * Build a faceted 3D triangular ridge mesh matching the reference art style:
 * angular rock planes, asymmetric crest lines, and front/side buttress spurs.
 */
function buildMountainMesh(kind: MountainKind, variant: number): {
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  facets: TriFacet[];
  creases: Array<[Vec3, Vec3]>;
} {
  const r = (salt: number) => hash2(variant * 13 + 7, salt, kind === 'peak' ? 701 : 503);
  const isPeak = kind === 'peak';
  const spanX = isPeak ? 48 + Math.floor(r(1) * 16) : 36 + Math.floor(r(1) * 14);
  const maxH = isPeak ? 62 + Math.floor(r(2) * 20) : 36 + Math.floor(r(2) * 14);
  const depthY = isPeak ? 22 : 18;

  const apexShift = (r(3) - 0.5) * spanX * 0.28;
  const leftPeakH = maxH * (0.48 + r(4) * 0.22);
  const rightPeakH = maxH * (0.42 + r(5) * 0.24);

  // Main ridge spine from west to east
  const wBase: Vec3 = { x: -spanX, y: 4, z: 0 };
  const wShoulder: Vec3 = { x: -spanX * 0.52, y: -4, z: leftPeakH };
  const apex: Vec3 = { x: apexShift, y: -depthY * 0.35, z: maxH };
  const eShoulder: Vec3 = { x: spanX * 0.54, y: -2, z: rightPeakH };
  const eBase: Vec3 = { x: spanX, y: 4, z: 0 };

  // Foreground jagged spur ridges descending toward the viewer (+y)
  const wSpurMid: Vec3 = { x: -spanX * 0.34 + (r(6) - 0.5) * 8, y: depthY * 0.45, z: maxH * 0.32 };
  const cSpurMid: Vec3 = { x: apexShift * 0.65 + (r(7) - 0.5) * 8, y: depthY * 0.52, z: maxH * 0.44 };
  const eSpurMid: Vec3 = { x: spanX * 0.36 + (r(8) - 0.5) * 8, y: depthY * 0.42, z: maxH * 0.28 };

  const f0: Vec3 = { x: -spanX * 0.72, y: depthY * 0.88, z: 0 };
  const f1: Vec3 = { x: -spanX * 0.16, y: depthY * 1.0, z: 0 };
  const f2: Vec3 = { x: spanX * 0.24, y: depthY * 0.96, z: 0 };
  const f3: Vec3 = { x: spanX * 0.74, y: depthY * 0.85, z: 0 };

  // Secondary lower rock crag on left or right
  const cragSide = r(9) > 0.5 ? 1 : -1;
  const cragTop: Vec3 = { x: cragSide * spanX * 0.62, y: depthY * 0.55, z: maxH * 0.28 };
  const cragL: Vec3 = { x: cragTop.x - 14, y: depthY * 0.95, z: 0 };
  const cragR: Vec3 = { x: cragTop.x + 14, y: depthY * 0.92, z: 0 };
  const cragF: Vec3 = { x: cragTop.x + cragSide * 3, y: depthY * 1.12, z: 0 };

  const facets: TriFacet[] = [
    // Western flank
    { a: wBase, b: wShoulder, c: wSpurMid },
    { a: wBase, b: wSpurMid, c: f0 },
    // West-central ridge face
    { a: wShoulder, b: apex, c: cSpurMid },
    { a: wShoulder, b: cSpurMid, c: wSpurMid },
    { a: wSpurMid, b: cSpurMid, c: f1 },
    { a: wSpurMid, b: f1, c: f0 },
    // East-central ridge face
    { a: apex, b: eShoulder, c: cSpurMid },
    { a: eShoulder, b: eSpurMid, c: cSpurMid },
    { a: cSpurMid, b: eSpurMid, c: f2 },
    { a: cSpurMid, b: f2, c: f1 },
    // Eastern flank
    { a: eShoulder, b: eBase, c: eSpurMid },
    { a: eSpurMid, b: eBase, c: f3 },
    { a: eSpurMid, b: f3, c: f2 },
    // Foreground crag buttress
    { a: cragL, b: cragTop, c: cragF },
    { a: cragTop, b: cragR, c: cragF },
  ];

  const creases: Array<[Vec3, Vec3]> = [
    [wBase, wShoulder],
    [wShoulder, apex],
    [apex, eShoulder],
    [eShoulder, eBase],
    [wShoulder, wSpurMid],
    [apex, cSpurMid],
    [eShoulder, eSpurMid],
    [cSpurMid, f1],
    [wSpurMid, f0],
    [eSpurMid, f2],
    [cragTop, cragF],
  ];

  const pad = 4;
  const width = spanX * 2 + pad * 2;
  const anchorX = Math.floor(width / 2);
  const topY = -maxH - depthY * 0.2 - pad;
  const botY = Math.ceil(depthY * 1.15 * 0.42) + pad;
  const height = Math.ceil(botY - topY);
  const anchorY = Math.ceil(-topY);

  return { width, height, anchorX, anchorY, facets, creases };
}

function drawLinePixel(
  buf: Uint8ClampedArray,
  mat: Uint8Array,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: readonly [number, number, number],
): void {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = -Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx + dy;

  for (let steps = 0; steps < 300; steps++) {
    if (ix0 >= 1 && iy0 >= 1 && ix0 < w - 1 && iy0 < h - 1 && mat[iy0 * w + ix0]) {
      const o = (iy0 * w + ix0) * 4;
      buf[o] = color[0];
      buf[o + 1] = color[1];
      buf[o + 2] = color[2];
      buf[o + 3] = 255;
    }
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; ix0 += sx; }
    if (e2 <= dx) { err += dx; iy0 += sy; }
  }
}

export function generateMountainSprite(
  kind: MountainKind,
  variant: number,
  season: Season,
  createSurface: (w: number, h: number) => HTMLCanvasElement | OffscreenCanvas = defaultSurface,
): MountainSprite {
  const mesh = buildMountainMesh(kind, variant);
  const { width: w, height: h, anchorX, anchorY, facets, creases } = mesh;
  const data = new Uint8ClampedArray(w * h * 4);
  const zbuf = new Float32Array(w * h).fill(-1e9);
  const mat = new Uint8Array(w * h);

  const snowy = season === 'winter' || kind === 'peak';

  for (let fi = 0; fi < facets.length; fi++) {
    const { a, b, c } = facets[fi];
    const ab = sub3(b, a);
    const ac = sub3(c, a);
    let n = normalize3(cross3(ab, ac));
    // Ensure normal faces outward toward viewer (+y) / sky (+z)
    if (n.y * 0.42 + n.z * 0.9 < 0) {
      n = { x: -n.x, y: -n.y, z: -n.z };
    }
    const lit = dot3(n, SUN_DIR);
    const upness = n.z;

    const pA = project(a);
    const pB = project(b);
    const pC = project(c);
    const ax = pA.x + anchorX, ay = pA.y + anchorY;
    const bx = pB.x + anchorX, by = pB.y + anchorY;
    const cx = pC.x + anchorX, cy = pC.y + anchorY;

    const minX = Math.max(1, Math.floor(Math.min(ax, bx, cx)));
    const maxX = Math.min(w - 2, Math.ceil(Math.max(ax, bx, cx)));
    const minY = Math.max(1, Math.floor(Math.min(ay, by, cy)));
    const maxY = Math.min(h - 2, Math.ceil(Math.max(ay, by, cy)));

    const denom = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(denom) < 0.001) continue;

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const w1 = ((by - cy) * (px + 0.5 - cx) + (cx - bx) * (py + 0.5 - cy)) / denom;
        const w2 = ((cy - ay) * (px + 0.5 - cx) + (ax - cx) * (py + 0.5 - cy)) / denom;
        const w3 = 1 - w1 - w2;
        if (w1 < -0.01 || w2 < -0.01 || w3 < -0.01) continue;

        const worldZ = w1 * a.z + w2 * b.z + w3 * c.z;
        const worldY = w1 * a.y + w2 * b.y + w3 * c.y;
        const depth = worldY * 2 + worldZ * 0.25;
        const idx = py * w + px;
        if (depth <= zbuf[idx]) continue;
        zbuf[idx] = depth;
        mat[idx] = 1;

        // Deterministic rock grain / snowdrift contour modulation
        const nVal = hash2(Math.floor(px / 3), Math.floor(py / 3), variant + fi * 17);
        const snowThresh = season === 'winter' ? 2 : 24 + (nVal - 0.5) * 14;
        const snowCovered = snowy && worldZ > snowThresh && (upness > 0.32 || (lit > 0.28 && worldZ > snowThresh + 8));

        let color: readonly [number, number, number];
        if (snowy) {
          if (snowCovered) {
            color = lit > 0.16 ? SNOW_PALETTE.snowLit : lit > -0.12 ? SNOW_PALETTE.snowMid : SNOW_PALETTE.snowShadow;
          } else if (lit > 0.22) {
            color = nVal > 0.55 ? SNOW_PALETTE.rockLit : SNOW_PALETTE.rockWarm;
          } else if (lit > -0.12) {
            color = SNOW_PALETTE.rockMid;
          } else if (lit > -0.38) {
            color = SNOW_PALETTE.rockDark;
          } else {
            color = SNOW_PALETTE.rockDeep;
          }
        } else {
          // Reference 2 alpine crag + grassy shoulder skirt
          const grassLine = 10 + (nVal - 0.5) * 6;
          if (kind === 'massif' && worldZ < grassLine && upness > 0.36) {
            color = lit > 0.2 ? ALPINE_PALETTE.grassLit : lit > -0.1 ? ALPINE_PALETTE.grassMid : ALPINE_PALETTE.grassDark;
          } else if (lit > 0.26) {
            color = nVal > 0.48 ? ALPINE_PALETTE.rockLit : ALPINE_PALETTE.rockWarm;
          } else if (lit > -0.04) {
            color = ALPINE_PALETTE.rockMid;
          } else if (lit > -0.34) {
            color = ALPINE_PALETTE.rockShadow;
          } else {
            color = ALPINE_PALETTE.rockDeep;
          }
        }

        const o = idx * 4;
        data[o] = color[0];
        data[o + 1] = color[1];
        data[o + 2] = color[2];
        data[o + 3] = 255;
      }
    }
  }

  const outlineColor = snowy ? SNOW_PALETTE.outline : ALPINE_PALETTE.outline;
  // Crisp angular ridge creases & geological cracks
  for (const [u, v] of creases) {
    const pU = project(u);
    const pV = project(v);
    drawLinePixel(data, mat, w, h, pU.x + anchorX, pU.y + anchorY, pV.x + anchorX, pV.y + anchorY, outlineColor);
  }

  // Selective outer silhouette outline (top, left, right — open along bottom skirt)
  const edgePixels: number[] = [];
  for (let y = 1; y < h - 2; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (mat[idx]) continue;
      if (mat[idx + w] || mat[idx - 1] || mat[idx + 1]) {
        edgePixels.push(idx);
      }
    }
  }
  for (const idx of edgePixels) {
    const o = idx * 4;
    data[o] = outlineColor[0];
    data[o + 1] = outlineColor[1];
    data[o + 2] = outlineColor[2];
    data[o + 3] = 255;
  }

  const canvas = createSurface(w, h);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  const img = ctx.createImageData(w, h);
  img.data.set(data);
  ctx.putImageData(img, 0, 0);

  return { image: canvas, width: w, height: h, anchorX, anchorY };
}

export class MountainCache {
  private readonly cache = new Map<string, MountainSprite>();

  get(kind: MountainKind, variant: number, season: Season): MountainSprite {
    const key = `${kind}|${variant}|${season}`;
    let sprite = this.cache.get(key);
    if (!sprite) {
      sprite = generateMountainSprite(kind, variant, season);
      this.cache.set(key, sprite);
    }
    return sprite;
  }
}

/**
 * Draw sunlit alpine highland meadows (Reference 2) or snow-draped foothill slopes (Reference 1)
 * using the continuous elevation gradient for smooth 3D slope shading.
 */
export function drawFoothillTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  seed: number,
  season: Season,
): void {
  const px = x * T;
  const py = y * T;
  const gx = sampleAlpineElevation(x + 1, y, seed) - sampleAlpineElevation(x - 1, y, seed);
  const gy = sampleAlpineElevation(x, y + 1, seed) - sampleAlpineElevation(x, y - 1, seed);
  // Upper-left light source: slopes facing (-1, -1) receive warm sunlight
  const slopeLit = -(gx + gy) * 18;
  const steepness = Math.hypot(gx, gy) * 18;
  const r1 = hash2(x, y, 31);
  const r2 = hash2(x, y, 32);
  const r3 = hash2(x, y, 33);

  if (season === 'winter') {
    ctx.fillStyle = slopeLit > 0.12 ? '#f3ede7' : slopeLit > -0.15 ? '#d9dfe6' : '#53839b';
  } else if (season === 'autumn') {
    ctx.fillStyle = slopeLit > 0.14 ? '#c4a64c' : slopeLit > -0.15 ? '#967b36' : '#655125';
  } else {
    // Reference 2 lush rolling green meadow palette
    ctx.fillStyle = slopeLit > 0.14 ? '#92d050' : slopeLit > -0.12 ? '#6db442' : '#4a8535';
  }
  ctx.fillRect(px, py, T + 0.5, T + 0.5);

  // Subtle turf mottling for layered meadow texture
  ctx.fillStyle =
    season === 'winter'
      ? (slopeLit > 0 ? '#e3e8ee' : '#6b97ae')
      : season === 'autumn'
        ? '#b08e3e'
        : (slopeLit > 0 ? '#7ec348' : '#3d742d');
  ctx.fillRect(px + Math.floor(r2 * 10) + 1, py + Math.floor(r3 * 10) + 1, 4, 2);
  ctx.fillRect(px + Math.floor(r3 * 9) + 3, py + Math.floor(r1 * 9) + 2, 3, 2);

  // Exposed alpine earth / rocky soil patches along steeper slopes & clearings
  if (steepness > 0.24 || r3 > 0.62) {
    const sx = px + 2 + Math.floor(r2 * 7);
    const sy = py + 2 + Math.floor(r1 * 7);
    ctx.fillStyle = season === 'winter' ? '#6a5d55' : '#6e5038';
    ctx.fillRect(sx, sy, 6, 4);
    ctx.fillStyle = season === 'winter' ? '#85776f' : '#8f694a';
    ctx.fillRect(sx + 1, sy, 4, 2);
    ctx.fillStyle = season === 'winter' ? '#b8b0aa' : '#a8835e';
    ctx.fillRect(sx + 1, sy + 1, 1, 1);
    ctx.fillRect(sx + 4, sy + 2, 1, 1);
  }

  // Dark grass-tuft clumps & alpine pebbles (Reference 2)
  const tuftX = px + Math.floor(r1 * 11) + 2;
  const tuftY = py + Math.floor(r2 * 11) + 2;
  if (season === 'winter') {
    ctx.fillStyle = slopeLit > 0 ? '#53839b' : '#f3ede7';
    ctx.fillRect(tuftX, tuftY, 3, 1);
  } else {
    ctx.fillStyle = '#2d5a28';
    ctx.fillRect(tuftX, tuftY, 3, 2);
    ctx.fillStyle = '#9ce05a';
    ctx.fillRect(tuftX, tuftY - 1, 2, 1);
  }

  // Scattered 3D limestone boulder outcrops on rocky meadows
  if (r1 > 0.72) {
    const bx = px + 2 + Math.floor(r2 * 8);
    const by = py + 4 + Math.floor(r1 * 7);
    ctx.fillStyle = '#333a42';
    ctx.fillRect(bx, by + 1, 5, 3);
    ctx.fillStyle = season === 'winter' ? '#6a97af' : '#9ca598';
    ctx.fillRect(bx + 1, by + 1, 4, 2);
    ctx.fillStyle = season === 'winter' ? '#f5efe9' : '#e2e6d8';
    ctx.fillRect(bx + 1, by, 3, 2);
  }
}

/**
 * Ground footprint underneath impassable Mountain / Peak tiles: blends seamlessly
 * into the surrounding foothills while 3D peaks rise upward above it.
 */
export function drawMountainGroundTile(
  ctx: CanvasRenderingContext2D,
  map: TileMap,
  x: number,
  y: number,
  season: Season,
): void {
  const px = x * T;
  const py = y * T;
  const t = map.get(x, y);
  const snowy = season === 'winter' || t === Terrain.Peak;
  const s = isMountainTerrain(map.get(x, y + 1));

  ctx.fillStyle = snowy ? '#507d94' : '#4a5a60';
  ctx.fillRect(px, py, T + 0.5, T + 0.5);

  const r1 = hash2(x, y, 47);
  ctx.fillStyle = snowy ? '#e6ded8' : '#79857d';
  ctx.fillRect(px + Math.floor(r1 * 8) + 2, py + 3, 5, 4);

  if (!s) {
    // Soft grounded shadow skirt along southern rim
    ctx.fillStyle = snowy ? '#3b5f74' : '#323e44';
    ctx.fillRect(px, py + T - 3, T + 0.5, 3);
  }
}

/**
 * Collect multi-tile 3D faceted mountain formations covering visible mountain terrain,
 * ready to be depth-sorted alongside trees and the player.
 */
export function collect3DMountains(
  ctx: CanvasRenderingContext2D,
  map: TileMap,
  cache: MountainCache,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  season: Season,
  time: number,
): MountainEntity[] {
  const entities: MountainEntity[] = [];
  const step = 3;
  const gx0 = Math.floor((x0 - 4) / step);
  const gx1 = Math.ceil((x1 + 4) / step);
  const gy0 = Math.floor((y0 - 2) / step);
  const gy1 = Math.ceil((y1 + 6) / step);

  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      // Check center & nearby tiles of this 3x3 macro cell for mountain terrain
      const cx = gx * step + 1;
      const cy = gy * step + 1;
      let anchorTileX = -1;
      let anchorTileY = -1;
      let hasPeak = false;

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (!map.inBounds(tx, ty)) continue;
          const t = map.get(tx, ty);
          if (t === Terrain.Peak) {
            hasPeak = true;
            anchorTileX = tx;
            anchorTileY = ty;
          } else if (t === Terrain.Mountain && anchorTileX < 0) {
            anchorTileX = tx;
            anchorTileY = ty;
          }
        }
      }

      if (anchorTileX < 0) continue;
      const kind: MountainKind = hasPeak ? 'peak' : 'massif';
      const variant = Math.floor(hash2(gx, gy, seed + 613) * 10);
      const sprite = cache.get(kind, variant, season);
      const jitterX = Math.round((hash2(gx, gy, seed + 614) - 0.5) * 16);
      const jitterY = Math.round((hash2(gx, gy, seed + 615) - 0.5) * 10);
      const worldX = anchorTileX * T + 8 + jitterX;
      const worldY = anchorTileY * T + 12 + jitterY;

      entities.push({
        y: worldY,
        draw: () => {
          ctx.drawImage(sprite.image, worldX - sprite.anchorX, worldY - sprite.anchorY);
          // Subtle alpine pixel cloud wisp drifting past high peaks (Reference 1)
          if (kind === 'peak' && variant % 3 === 0) {
            const drift = Math.round(Math.sin(time * 0.35 + gx + gy) * 9);
            const cxCloud = worldX + (variant % 2 === 0 ? 18 : -28) + drift;
            const cyCloud = worldY - sprite.anchorY + 14;
            ctx.fillStyle = 'rgba(130, 128, 152, 0.55)';
            ctx.fillRect(cxCloud + 1, cyCloud + 3, 14, 2);
            ctx.fillStyle = 'rgba(244, 238, 240, 0.85)';
            ctx.fillRect(cxCloud + 2, cyCloud + 1, 11, 2);
            ctx.fillRect(cxCloud + 4, cyCloud, 6, 2);
          }
        },
      });
    }
  }

  return entities;
}
